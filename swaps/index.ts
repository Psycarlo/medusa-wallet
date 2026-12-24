import { randomUUID } from 'expo-crypto'

import { queryClient, refreshPayments } from '@/api/queryClient'
import { SWAP_INVOICE_EXPIRY } from '@/config/swaps'
import {
  createSwap,
  isFinished,
  type Swap,
  type SwapEvent,
  type SwapSource,
  type SwapTarget
} from '@/machines/swap'
import { useSettingsStore } from '@/store/settings'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { useSwapServerStore } from '@/store/swapServer'
import type { User } from '@/types/wallet'
import { getAccountId } from '@/utils/wallet'

import { createSwapEngine } from './engine'
import { parseReceiveLimit } from './limits'
import { createSwapAccount } from './lnbits'
import { hasSwapWallet, restoreSwapWallet, swapWallet } from './wallet'

/** The engine of the app, with its saved swaps and the account signed in */

/** The one of the swap, or the default one if it was deleted meanwhile */
function getAccount({ accountId, walletId, stage }: Swap) {
  const user = queryClient.getQueryData<User>(['user'])
  const { lnbitsUrl } = useSettingsStore.getState()
  if (!user || getAccountId(user, lnbitsUrl) !== accountId) return null

  const wallet =
    user.wallets.find(({ id }) => id === walletId) ??
    (stage === 'sending' ? user.wallets[0] : undefined)
  return wallet ? createSwapAccount(wallet) : null
}

function saveSwap(swap: Swap) {
  useSwapsStore.getState().saveSwap(swap)
  if (isFinished(swap)) refreshPayments()
}

const engine = createSwapEngine({
  wallet: swapWallet,
  getAccount,
  load: () => getActiveSwap(useSwapsStore.getState()),
  save: saveSwap,
  onStep: (error) => useSwapServerStore.getState().setFailing(!!error)
})

/**
 * Limits and fees of the server. The first time it also creates the swap
 * wallet, without telling: there is nothing to save until it has sats.
 */
async function getSwapServer(accountId: string) {
  const { wallet, setWallet } = useSwapsStore.getState()
  if (!wallet) setWallet({ ownerId: accountId, backedUp: false })
  return swapWallet.getServer()
}

/** What is on the phone, and deposits that no swap took */
async function getSwapBalance() {
  // Without a connection it is what the wallet knew before
  await swapWallet.sync().catch(() => {})
  const [{ held, renewing }, { confirmed, pending }] = await Promise.all([
    swapWallet.getBalance(),
    swapWallet.getDeposit()
  ])
  return { held: held + renewing, deposited: confirmed, arriving: pending }
}

function checkIsAlone() {
  if (getActiveSwap(useSwapsStore.getState()))
    throw new Error('There is a swap already')
}

/** Replaces the empty swap wallet by the one of `phrase` */
async function restoreSwaps(phrase: string, accountId: string) {
  checkIsAlone()
  await restoreSwapWallet(phrase, checkIsAlone)
  useSwapsStore.getState().setWallet({ ownerId: accountId, backedUp: true })
}

/** Sends back a deposit that no swap is using. Resolves with the txid */
async function returnDeposit(address: string) {
  checkIsAlone()
  return swapWallet.returnDeposit(address)
}

/**
 * Continues the unfinished swap. Also without one the wallet has to open from
 * time to time: that is when the server gets asked to renew the sats in it.
 */
async function continueSwaps() {
  if (getActiveSwap(useSwapsStore.getState())) return engine.run()
  if (hasSwapWallet()) await swapWallet.sync()
}

type SwapRequest = {
  source: SwapSource
  target: SwapTarget
  sats: number
  accountId: string
  walletId: string
  maxFeeRate: number
}

/** Saves a new swap and starts it. Nothing moves before it is saved */
async function startSwap({ source, sats, ...request }: SwapRequest) {
  checkIsAlone()
  const { held, renewing } = await swapWallet.getBalance()
  const heldBefore = held + renewing

  async function createInvoice() {
    try {
      return await swapWallet.createInvoice(sats, SWAP_INVOICE_EXPIRY)
    } catch (error) {
      const limit =
        error instanceof Error ? parseReceiveLimit(error.message) : null
      if (limit) useSwapServerStore.getState().setMaxReceive(limit)
      throw error
    }
  }

  const swap = createSwap({
    ...request,
    id: randomUUID(),
    source,
    sats: source === 'phone' ? heldBefore : sats,
    createdAt: Date.now(),
    heldBefore,
    ...(source === 'wallet' && { invoice: await createInvoice() }),
    ...(source === 'deposit' && {
      depositAddress: await swapWallet.createDepositAddress()
    })
  })

  // It took a while to get here
  checkIsAlone()
  useSwapsStore.getState().saveSwap(swap)
  engine.run()
  return swap
}

/** What the user decided about a swap */
function updateSwap(
  id: Swap['id'],
  event: Extract<SwapEvent, { type: 'RETRIED' | 'REDIRECTED' | 'CANCELLED' }>
) {
  engine.dispatch(id, event)
  engine.run()
}

export {
  continueSwaps,
  getSwapBalance,
  getSwapServer,
  restoreSwaps,
  returnDeposit,
  startSwap,
  updateSwap
}
