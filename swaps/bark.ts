import {
  AutoRefreshStrategy,
  type Config,
  generateMnemonic,
  type LightningSendStatus,
  LightningSendStatus_Tags as SendTag,
  Network as BarkNetwork,
  OnchainWallet,
  type OnchainWalletLike,
  validateMnemonic,
  VtxoState_Tags as VtxoTag,
  Wallet,
  walletExists,
  type WalletLike,
  WalletOpenArgs
} from '@secondts/bark-react-native'

import esplora from '@/api/esplora'
import { NETWORK, type Network } from '@/config/network'
import { ARK_SERVER } from '@/config/swaps'
import { decodeBolt11 } from '@/utils/bolt11'
import { wait } from '@/utils/time'

import { getSendFeeRate, type SwapFees } from './quote'
import {
  findOnchainSend,
  findRecords,
  getRecordTxid,
  isFailed
} from './records'
import type { SendState, SwapWallet } from './types'

/**
 * The swap wallet, made with Bark. The only file that knows the SDK: the rest
 * of the app works with the `SwapWallet` interface.
 *
 * What each call means after a crash was learned from Swaptopia (MIT,
 * Copyright (c) 2026 grubles), see `swaps/LICENSE-swaptopia`.
 */

type OpenBark = { wallet: WalletLike; onchain: OnchainWalletLike }

type SwapServer = {
  /** Smallest and biggest swaps, 0 when there is no maximum */
  minBoard: number
  maxVtxo: number
  boardConfirmations: number
  fees: SwapFees
}

const NETWORKS: Record<Network, BarkNetwork> = {
  mainnet: BarkNetwork.Bitcoin,
  signet: BarkNetwork.Signet,
  regtest: BarkNetwork.Regtest
}

const CONFIG: Config = {
  serverAddress: ARK_SERVER.server,
  esploraAddress: ARK_SERVER.esplora,
  boardLifetime: ARK_SERVER.boardLifetime,
  // The server renews the sats before they expire, also with the app closed
  autoRefreshStrategy: AutoRefreshStrategy.Delegated
}

/** After opening, the first answers about the server come empty */
const INFO_ATTEMPTS = 8
const INFO_INTERVAL = 400

const SAT_PER_VB = 250

/**
 * More than what the phone ever holds: the answer is then the price of the
 * server, and not the one of some of its sats.
 */
const PRICED_SATS = 100_000_000

function isUnknownInvoice(error: unknown) {
  return (
    error instanceof Error &&
    /no pending lightning receive|no lightning receive/i.test(error.message)
  )
}

/** The server decides for how long an invoice can be paid */
function isExpiryRefused(error: unknown) {
  return (
    error instanceof Error &&
    /custom invoice expir|invoice expiry of \d+s exceeds the maximum/i.test(
      error.message
    )
  )
}

function toSendState(status: LightningSendStatus): SendState {
  switch (status.tag) {
    case SendTag.Paid:
      return { state: 'paid', proof: status.inner.preimage }
    case SendTag.InProgress:
      return { state: 'pending' }
    case SendTag.Unknown:
      return { state: 'none' }
  }
}

function createPhrase() {
  return generateMnemonic()
}

function isValidPhrase(phrase: string) {
  try {
    return validateMnemonic(phrase)
  } catch {
    return false
  }
}

/** Whether there is a wallet in the folder. Throws when it can't be read */
function hasBark(folder: string) {
  return walletExists(folder)
}

/** Opens the wallet of the folder, or creates it there */
async function openBark(phrase: string, folder: string): Promise<OpenBark> {
  const network = NETWORKS[NETWORK]
  const onchain = await OnchainWallet.default_(network, phrase, CONFIG, folder)
  const wallet = await Wallet.open(
    network,
    phrase,
    CONFIG,
    WalletOpenArgs.create({ datadir: folder, onchain })
  )
  return { wallet, onchain }
}

/** Finds the deposits made before the phrase got to this phone */
async function scanBark({ onchain }: OpenBark) {
  await onchain.initialScan(undefined)
}

/** Has to end before the same folder is opened again, or deleted */
async function closeBark({ wallet, onchain }: OpenBark) {
  await wallet.stopDaemonWait()
  if (Wallet.instanceOf(wallet)) wallet.uniffiDestroy()
  if (OnchainWallet.instanceOf(onchain)) onchain.uniffiDestroy()
}

/** `open` opens the wallet the first time and gives the same one after that */
function createSwapWallet(open: () => Promise<OpenBark>) {
  async function getInfo() {
    const { wallet } = await open()
    for (let attempt = 0; attempt < INFO_ATTEMPTS; attempt++) {
      // oxlint-disable-next-line no-await-in-loop
      const info = await wallet.arkInfo()
      if (info) return info
      // oxlint-disable-next-line no-await-in-loop
      await wait(INFO_INTERVAL)
    }
    throw new Error('The swap server did not answer')
  }

  /** The wallet can be behind: what it says alone was seen too low before */
  async function getFeeRate() {
    const { onchain } = await open()
    const feeRate = await esplora.getFeeRate()
    const own = await onchain
      .feeRates()
      .then(({ fastSatPerKwu }) => Number(fastSatPerKwu) / SAT_PER_VB)
      .catch(() => 0)
    return feeRate && Math.max(feeRate, own)
  }

  async function getHistory() {
    const { wallet } = await open()
    return wallet.history()
  }

  const swapWallet: SwapWallet = {
    sync: async () => {
      const { wallet } = await open()
      await wallet.sync()
    },
    getBalance: async () => {
      const { wallet } = await open()
      const balance = await wallet.balance()
      return {
        // The ones that need to be renewed can still be sent
        held: Number(balance.spendableSats + balance.needsRefreshSats),
        renewing: Number(balance.pendingInRoundSats)
      }
    },
    getLimits: async () => {
      const { minBoardAmountSats, maxVtxoAmountSats } = await getInfo()
      return {
        minBoard: Number(minBoardAmountSats),
        maxVtxo: Number(maxVtxoAmountSats ?? 0)
      }
    },
    getFeeRate: () => getFeeRate(),

    createInvoice: async (sats, expirySeconds) => {
      const { wallet } = await open()
      const amount = BigInt(sats)
      const { invoice, paymentHash } = await wallet
        .bolt11Invoice(amount, undefined, undefined, BigInt(expirySeconds))
        .catch((error: unknown) => {
          if (!isExpiryRefused(error)) throw error
          return wallet.bolt11Invoice(amount, undefined, undefined, undefined)
        })

      const decoded = decodeBolt11(invoice)
      if (decoded?.amountMsat !== sats * 1000)
        throw new Error('The swap server made an invoice for another amount')
      return { bolt11: invoice, paymentHash, expiresAt: decoded.expiresAt }
    },
    claim: async (paymentHash) => {
      const { wallet } = await open()
      try {
        const { state } = await wallet
          .tryClaimLightningReceive(paymentHash, false)
          .catch(() => wallet.lightningReceiveState(paymentHash))
        if (state === 'awaiting-payment') return 'waiting'
        return state === 'settled' ? 'settled' : 'claiming'
      } catch (error) {
        if (isUnknownInvoice(error)) return 'unknown'
        throw error
      }
    },

    createDepositAddress: async () => {
      const { onchain } = await open()
      return onchain.newAddress()
    },
    getDeposit: async () => {
      const { onchain } = await open()
      await onchain.sync()
      const { confirmedSats, totalSats } = await onchain.balance()
      return {
        confirmed: Number(confirmedSats),
        pending: Number(totalSats - confirmedSats)
      }
    },
    board: async (max) => {
      const { wallet } = await open()
      const boardAll = () => wallet.boardAll(undefined)
      // A bit over the maximum there is not enough left to pay the miners, but
      // the whole deposit fits after their fee
      const board =
        max === null
          ? await boardAll()
          : await wallet
              .boardAmount(BigInt(max), undefined)
              .catch((error: unknown) =>
                boardAll().catch(() => {
                  throw error
                })
              )
      return {
        vtxoId: board.vtxoId,
        txid: board.txid,
        sats: Number(board.amountSats)
      }
    },
    findBoard: async (since) => {
      const { wallet } = await open()
      const records = findRecords(await getHistory(), 'board', since)
      const record = records.find((candidate) => !isFailed(candidate))
      if (!record) return null

      const boards = await wallet.pendingBoards()
      const board = boards.find(({ movementId }) => movementId === record.id)
      const vtxoId = board?.vtxoId ?? record.outputVtxoIds[0]
      if (!vtxoId) return null
      return {
        vtxoId,
        txid: board?.txid ?? getRecordTxid(record) ?? '',
        sats: Number(board?.amountSats ?? record.effectiveBalanceSats)
      }
    },
    getBoardState: async (vtxoId) => {
      const { wallet } = await open()
      await wallet.syncPendingBoards()
      const boards = await wallet.pendingBoards()
      if (boards.some((board) => board.vtxoId === vtxoId)) return 'pending'

      try {
        const { state } = await wallet.getVtxoById(vtxoId)
        if (state.tag === VtxoTag.Spendable) return 'ready'
        return state.tag === VtxoTag.Locked ? 'pending' : 'spent'
      } catch (error) {
        // Only this answer means that it is gone
        if (
          error instanceof Error &&
          /not found|cannot be found/i.test(error.message)
        )
          return 'missing'
        throw error
      }
    },

    getMaxLightningSend: async (held) => {
      const { wallet } = await open()
      // The fee depends on the pieces that are spent, so there is no formula.
      // Without pieces the estimate is only a guess of the server.
      async function isEnough(sats: number) {
        const { feeSats, vtxosSpent } = await wallet.estimateLightningSendFee(
          BigInt(sats)
        )
        return vtxosSpent.length > 0 && sats + Number(feeSats) <= held
      }

      let max = 0
      let tooMuch = held + 1
      while (tooMuch - max > 1) {
        const middle = Math.floor((max + tooMuch) / 2)
        // oxlint-disable-next-line no-await-in-loop
        if (await isEnough(middle)) max = middle
        else tooMuch = middle
      }
      return max
    },
    payInvoice: async (bolt11) => {
      const { wallet } = await open()
      return toSendState(
        await wallet.payLightningInvoice(bolt11, undefined, true, undefined)
      )
    },
    getLightningSend: async (paymentHash) => {
      const { wallet } = await open()
      const send = toSendState(await wallet.lightningSendState(paymentHash))
      if (send.state !== 'pending') return send
      // This one also continues what a crash left halfway
      return toSendState(await wallet.checkLightningPayment(paymentHash, false))
    },

    quoteOnchainSend: async (address) => {
      const { wallet } = await open()
      const fee = await wallet.estimateOffboardAllFee(address)
      return { sats: Number(fee.netAmountSats), fee: Number(fee.feeSats) }
    },
    sendOnchain: async (address) => {
      const { wallet } = await open()
      const { txid } = await wallet.offboardAll(address)
      return txid
    },
    findOnchainSend: async (address, since) =>
      findOnchainSend(await getHistory(), address, since)
  }

  /** In sat/vB. The one of the chain is close when the server doesn't tell */
  async function getPayoutFeeRate(onchainSend: SwapFees['onchainSend']) {
    const { wallet, onchain } = await open()
    const [estimate, { regularSatPerKwu }] = await Promise.all([
      wallet
        .estimateSendOnchainFee(ARK_SERVER.sampleAddress, BigInt(PRICED_SATS))
        .catch(() => null),
      onchain.feeRates()
    ])
    return (
      (estimate &&
        getSendFeeRate(Number(estimate.feeSats), PRICED_SATS, onchainSend)) ??
      Math.max(1, Number(regularSatPerKwu) / SAT_PER_VB)
    )
  }

  /** Limits and fees of the server, to quote a swap */
  async function getServer(): Promise<SwapServer> {
    const info = await getInfo()
    const { board, lightningReceive, lightningSend, offboard } =
      info.feeSchedule
    const toTiers = (table: typeof offboard.ppmExpiryTable) =>
      table.map(({ expiryBlocksThreshold, ppm }) => ({
        blocks: expiryBlocksThreshold,
        ppm: Number(ppm)
      }))
    const onchainSend = {
      base: Number(offboard.baseFeeSats),
      vbytes: Number(offboard.fixedAdditionalVb),
      tiers: toTiers(offboard.ppmExpiryTable)
    }
    const [boardFeeRate, sendFeeRate] = await Promise.all([
      getFeeRate(),
      getPayoutFeeRate(onchainSend)
    ])

    return {
      minBoard: Number(info.minBoardAmountSats),
      maxVtxo: Number(info.maxVtxoAmountSats ?? 0),
      boardConfirmations: info.requiredBoardConfirmations,
      fees: {
        boardFeeRate,
        sendFeeRate,
        boardLifetime: Math.min(ARK_SERVER.boardLifetime, info.vtxoLifetime),
        receive: {
          base: Number(lightningReceive.baseFeeSats),
          ppm: Number(lightningReceive.ppm)
        },
        board: {
          min: Number(board.minFeeSats),
          base: Number(board.baseFeeSats),
          ppm: Number(board.ppm)
        },
        lightningSend: {
          min: Number(lightningSend.minFeeSats),
          base: Number(lightningSend.baseFeeSats),
          tiers: toTiers(lightningSend.ppmExpiryTable)
        },
        onchainSend
      }
    }
  }

  /** Sends back a deposit that never got into a swap. Resolves with the txid */
  async function returnDeposit(address: string) {
    const { onchain } = await open()
    await onchain.sync()
    const [{ confirmedSats }, coins, { regularSatPerKwu }] = await Promise.all([
      onchain.balance(),
      onchain.utxos(),
      onchain.feeRates()
    ])
    const feeRate = Math.max(
      1,
      Math.ceil(Number(regularSatPerKwu) / SAT_PER_VB)
    )
    const sats = Number(confirmedSats) - getReturnFee(coins.length, feeRate)
    if (sats < DUST) throw new Error('The fee takes the whole deposit')
    return onchain.send(address, BigInt(sats), BigInt(feeRate))
  }

  return { ...swapWallet, getServer, returnDeposit }
}

/** Sats that cost more to spend than what they are worth */
const DUST = 546

/** One output and no change. What is left over goes to the miners too */
function getReturnFee(coins: number, feeRate: number) {
  return Math.ceil((11 + coins * 58 + 43) * feeRate) + 50
}

export type { OpenBark }
export {
  closeBark,
  createPhrase,
  createSwapWallet,
  hasBark,
  isValidPhrase,
  openBark,
  scanBark
}
