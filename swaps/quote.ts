import type { SwapSource, SwapTarget } from '@/machines/swap'
import { estimateFeeReserve, getMaxSendable } from '@/utils/wallet'

import {
  getBoardFee,
  getMaxSwap,
  getMinDeposit,
  MIN_ONCHAIN_PAYOUT,
  type SwapLimits
} from './limits'

/** Fee per million sats, for sats that last at least `blocks` more */
type FeeTier = { blocks: number; ppm: number }

/** What the Ark server and the miners charge */
type SwapFees = {
  /** Of a deposit, in sat/vB. `null` when unknown */
  boardFeeRate: number | null
  /** Of a payment to an address, in sat/vB */
  sendFeeRate: number
  /** Blocks that the sats of a deposit last */
  boardLifetime: number
  receive: { base: number; ppm: number }
  board: { min: number; base: number; ppm: number }
  lightningSend: { min: number; base: number; tiers: FeeTier[] }
  onchainSend: { base: number; vbytes: number; tiers: FeeTier[] }
}

type SwapQuote = {
  /** Most that LNbits can charge to pay the swap wallet, over the amount */
  lightningFee: number
  serverFee: number
  minerFee: number
  /** All of them, and their share of the amount */
  fee: number
  feeRate: number
  arrives: number
  /** The payout is stopped above this share, to ask the user again */
  maxFeeRate: number
}

const MILLION = 1_000_000
/** What the server counts for a taproot address, the longest one */
const OUTPUT_VBYTES = 34
/** The fee can move a bit until the payout without asking again */
const FEE_ROOM = 2
const MIN_FEE_RATE = 0.01

function getShare(sats: number, ppm: number) {
  return Math.ceil((sats * ppm) / MILLION)
}

/** The server charges less for sats that are closer to their end */
function getTierRate(tiers: FeeTier[], blocksLeft: number) {
  const reached = tiers.filter(({ blocks }) => blocks <= blocksLeft)
  return reached.sort((a, b) => b.blocks - a.blocks)[0]?.ppm ?? 0
}

/**
 * The server has its own fee rate for payments to an address, and only tells
 * the whole fee. `null` when it does not add up.
 */
function getSendFeeRate(
  fee: number,
  sats: number,
  { base, vbytes, tiers }: SwapFees['onchainSend']
) {
  const miner = fee - base - getShare(sats, getTierRate(tiers, Infinity))
  return miner > 0 ? miner / (vbytes + OUTPUT_VBYTES) : null
}

type QuoteInput = {
  source: SwapSource
  target: SwapTarget['type']
  sats: number
  /** Sats that are already on the phone: they go in the same payout */
  held: number
  fees: SwapFees
}

/** Fees to fill the swap wallet with `sats` */
function getArrivalFees(source: SwapSource, sats: number, fees: SwapFees) {
  switch (source) {
    case 'wallet':
      return {
        lightning: estimateFeeReserve(sats),
        server: fees.receive.base + getShare(sats, fees.receive.ppm),
        miner: 0
      }
    case 'deposit': {
      const { min, base, ppm } = fees.board
      return {
        lightning: 0,
        server: Math.max(min, base + getShare(sats, ppm)),
        miner: getBoardFee(fees.boardFeeRate ?? 0)
      }
    }
    case 'phone':
      return { lightning: 0, server: 0, miner: 0 }
  }
}

/** Fees to send everything out of the swap wallet */
function getPayoutFees({ source, target, fees }: QuoteInput, sats: number) {
  // Sats that came with a Lightning payment, or that nobody knows how long
  // they last, are the ones that cost the most
  const blocksLeft = source === 'deposit' ? fees.boardLifetime : Infinity

  if (target === 'address') {
    const { base, vbytes, tiers } = fees.onchainSend
    return {
      server: base + getShare(sats, getTierRate(tiers, blocksLeft)),
      miner: Math.ceil((vbytes + OUTPUT_VBYTES) * fees.sendFeeRate)
    }
  }

  const { min, base, tiers } = fees.lightningSend
  const share = getShare(sats, getTierRate(tiers, blocksLeft))
  return { server: Math.max(min, base + share), miner: 0 }
}

/** What a swap costs and what arrives. The fees are a bit on the high side */
function getSwapQuote(input: QuoteInput): SwapQuote {
  const { source, sats, held, fees } = input
  const arrival = getArrivalFees(source, sats, fees)
  // Only what is already there moves in a swap from the phone
  const funded =
    source === 'phone'
      ? sats
      : Math.max(0, sats - arrival.server - arrival.miner) + held
  const payout = getPayoutFees(input, funded)
  const payoutFee = payout.server + payout.miner

  const serverFee = arrival.server + payout.server
  const minerFee = arrival.miner + payout.miner
  const fee = arrival.lightning + serverFee + minerFee

  return {
    lightningFee: arrival.lightning,
    serverFee,
    minerFee,
    fee,
    feeRate: sats > 0 ? fee / sats : 0,
    arrives: Math.max(0, funded - payoutFee),
    maxFeeRate:
      funded > 0 ? Math.max(MIN_FEE_RATE, (payoutFee / funded) * FEE_ROOM) : 0
  }
}

/**
 * Smallest amount to swap for `target` sats to arrive. `getArrival` never
 * grows faster than the amount, so adding what is missing can't go too far.
 *
 * Ported from Swaptopia (MIT, Copyright (c) 2026 grubles), see
 * `swaps/LICENSE-swaptopia`.
 */
function findSwapAmount(target: number, getArrival: (sats: number) => number) {
  let sats = target
  let arrives = getArrival(sats)
  while (arrives < target) {
    // While the fees take everything there is nothing to measure
    sats += arrives > 0 ? target - arrives : sats
    arrives = getArrival(sats)
  }
  return sats
}

type RangeInput = Omit<QuoteInput, 'sats'> & {
  limits: SwapLimits
  /** Most sats that arrive over Lightning, `null` when it is not known */
  maxReceive: number | null
  /** Of the wallet that pays */
  balance: number
}

/** Smallest and largest swap. There is nothing to choose when min > max */
function getSwapRange({ limits, maxReceive, balance, ...input }: RangeInput) {
  const { source, held, fees } = input

  switch (source) {
    case 'wallet': {
      const max = getMaxSwap(limits.maxVtxo, maxReceive) ?? Infinity
      return {
        min: findSwapAmount(
          MIN_ONCHAIN_PAYOUT,
          (sats) => getSwapQuote({ ...input, sats }).arrives
        ),
        max: Math.min(max, getMaxSendable(balance))
      }
    }
    case 'deposit':
      return {
        min: getMinDeposit(limits.minBoard, fees.boardFeeRate),
        max: getMaxSwap(limits.maxVtxo, null) ?? Infinity
      }
    // Everything goes, there is no amount
    case 'phone':
      return { min: held, max: held }
  }
}

export type { SwapFees, SwapQuote }
export { findSwapAmount, getSendFeeRate, getSwapQuote, getSwapRange }
