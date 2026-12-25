import {
  isFinished,
  isSameTarget,
  isSending,
  type Swap,
  type SwapEvent,
  swapReducer
} from '@/machines/swap'
import { wait } from '@/utils/time'

import {
  getMissingDeposit,
  isUnderMinBoard,
  MIN_ONCHAIN_PAYOUT
} from './limits'
import type { PayAnswer, SwapAccount, SwapWallet } from './types'

/**
 * Runs swaps. It looks at the saved swap, does the next thing and saves what
 * happened, one step at a time, so it can be stopped at any moment.
 *
 * Rules that protect the sats:
 *
 * 1. Save before acting: the invoice, or that a transaction starts, is on disk
 *    before any sats move.
 * 2. Never pay twice: when it is not known how a payment ended, ask for it.
 *    While the answer is not clear, wait.
 * 3. Never say that it is done before there is a proof.
 * 4. The user can cancel or send the sats somewhere else at any moment, so
 *    sats only move when the swap is still the one that was looked at.
 *
 * Ported from the engine of Swaptopia (MIT, Copyright (c) 2026 grubles), see
 * `swaps/LICENSE-swaptopia`.
 */

const SECOND = 1000

/** Until the next look at something, in milliseconds */
const POLL = {
  claim: 1.5 * SECOND,
  /** LNbits, to know about a payment that did not answer */
  payment: 5 * SECOND,
  deposit: 8 * SECOND,
  board: 10 * SECOND,
  /** A payout that is on its way */
  payout: 4 * SECOND,
  /** The user has to sign in */
  account: 10 * SECOND
}

/** The calls can stay without an answer forever */
const TIMEOUT = {
  read: 20 * SECOND,
  board: 120 * SECOND,
  onchain: 120 * SECOND,
  /** Trying several routes takes a while */
  lightning: 300 * SECOND
}

/** Between failed attempts, the last one repeats */
const RETRY_DELAYS = [3 * SECOND, 10 * SECOND, 30 * SECOND]

/** Failed payouts before the user has to decide what to do */
const MAX_FAILED_SENDS = 4
/** Looks without finding a board before it is given up */
const MAX_BOARD_MISSES = 3
/** The same for a board that was spent, whose sats take a bit to show up */
const MAX_SPENT_LOOKS = 30
/** An invoice this close to its end is not paid any more */
const EXPIRY_MARGIN = 60 * SECOND
/**
 * After its invoice ends, a payment that nobody claimed goes back by itself in
 * some hours. Then there is nothing to wait for, even if LNbits is not there
 * to say it.
 */
const GIVE_UP_AFTER = 24 * 60 * 60 * SECOND
/** The sats that arrive can be a little less because of the fees */
const MIN_ARRIVAL = 0.98

type SwapEngineOptions = {
  wallet: SwapWallet
  /** `null` while the account of the swap is not signed in */
  getAccount: (swap: Swap) => SwapAccount | null
  /** The unfinished swap */
  load: () => Swap | null
  save: (swap: Swap) => void
  /** With the error of the last step, or `null` when it went well */
  onStep?: (error: unknown) => void
  now?: () => number
  sleep?: (milliseconds: number) => Promise<void>
}

function getRetryDelay(failures: number) {
  return RETRY_DELAYS[Math.min(failures, RETRY_DELAYS.length) - 1] ?? 0
}

function getExpectedArrival(sats: number) {
  return Math.floor(sats * MIN_ARRIVAL)
}

function createSwapEngine({
  wallet,
  getAccount,
  load,
  save,
  onStep,
  now = Date.now,
  sleep = wait
}: SwapEngineOptions) {
  /**
   * Something that moves sats was called and did not answer. It may still
   * happen, even after a timeout, so nothing else can move meanwhile.
   */
  let moving = false
  /** Payments asked to LNbits since the app was opened, by hash */
  const payments = new Map<string, PayAnswer | 'asking'>()
  let paymentCheckedAt = 0
  let boardMisses = 0
  /** Deposit that the server refused, and what it needs */
  let refusedDeposit = { sats: 0, missing: 0 }

  /** Whether the swap accepted the event */
  function dispatch(id: Swap['id'], event: SwapEvent) {
    const swap = load()
    if (swap?.id !== id) return false
    const next = swapReducer(swap, event)
    if (next !== swap) save(next)
    return next !== swap
  }

  /** The user did not decide something else since `swap` was loaded */
  function isCurrent({ id, stage, target, walletId }: Swap) {
    const swap = load()
    return (
      swap?.id === id &&
      swap.stage === stage &&
      swap.walletId === walletId &&
      isSameTarget(swap.target, target)
    )
  }

  async function withTimeout<T>(call: Promise<T>, timeout: number) {
    return Promise.race([
      call,
      sleep(timeout).then<never>(() => {
        throw new Error('The swap wallet did not answer')
      })
    ])
  }

  function read<T>(call: Promise<T>) {
    return withTimeout(call, TIMEOUT.read)
  }

  function move<T>(call: Promise<T>, timeout: number) {
    moving = true
    const end = () => {
      moving = false
    }
    call.then(end, end)
    return withTimeout(call, timeout)
  }

  /** The wallet works with what it knew before when it can't sync */
  async function sync() {
    try {
      await read(wallet.sync())
    } catch {
      //
    }
  }

  /** The payout starts when the wallet has at least `expected` new sats */
  async function findArrival({ id, heldBefore }: Swap, expected: number) {
    const { held, renewing } = await read(wallet.getBalance())
    const sats = held + renewing
    if (sats - heldBefore < Math.max(1, expected)) return false
    dispatch(id, { type: 'FUNDED', sats })
    return true
  }

  /**
   * Asks LNbits to pay the swap wallet. LNbits answers when the swap wallet
   * takes the sats, so waiting here would block both forever.
   */
  function askForPayment(account: SwapAccount, invoice: Swap['invoice']) {
    if (!invoice) return
    const { paymentHash } = invoice
    payments.set(paymentHash, 'asking')
    account.pay(invoice).then(
      (answer) => payments.set(paymentHash, answer),
      () => payments.set(paymentHash, { type: 'unknown' })
    )
  }

  /** `created`, `paying` and `claiming` */
  async function stepPayment(
    swap: Swap,
    invoice: NonNullable<Swap['invoice']>
  ) {
    const { id, stage } = swap
    const { paymentHash, expiresAt } = invoice
    const account = getAccount(swap)
    const expired = now() > expiresAt - EXPIRY_MARGIN

    if (stage === 'created') {
      if (expired)
        dispatch(id, { type: 'NOT_PAID', failure: 'expired', at: now() })
      if (expired || !account) return POLL.account
      dispatch(id, { type: 'PAY_STARTED' })
      askForPayment(account, invoice)
      return POLL.claim
    }

    // The wallet also claims by itself, and forgets the invoice when it does.
    // Then only the balance knows.
    if (await findArrival(swap, getExpectedArrival(swap.sats))) return 0

    const claim = await read(wallet.claim(paymentHash))
    if (claim === 'settled') {
      await findArrival(swap, 1)
      return POLL.claim
    }
    if (claim === 'claiming') {
      dispatch(id, { type: 'CLAIM_STARTED' })
      return POLL.claim
    }
    if (now() > expiresAt + GIVE_UP_AFTER) {
      dispatch(id, { type: 'NOT_PAID', failure: 'expired', at: now() })
      return 0
    }
    if (!account) return POLL.claim

    const answer = payments.get(paymentHash)
    if (answer === 'asking') return POLL.claim
    if (answer?.type === 'refused') {
      // It can be about a second request, while the first one is paying
      const state = await read(account.getPaymentState(paymentHash))
      if (state === 'success' || state === 'pending')
        payments.set(paymentHash, { type: 'accepted' })
      else
        dispatch(id, { type: 'NOT_PAID', failure: answer.failure, at: now() })
      return 0
    }

    // The app was closed, or LNbits did not say how it ended. The server also
    // gives the payment back when the app is closed for hours before claiming.
    if (now() - paymentCheckedAt < POLL.payment) return POLL.claim
    paymentCheckedAt = now()
    // Without a connection to LNbits the wallet can still get the sats
    const state = await read(account.getPaymentState(paymentHash)).catch(
      () => 'pending' as const
    )
    if (state === 'failed')
      dispatch(id, { type: 'NOT_PAID', failure: 'noRoute', at: now() })
    if (state === null && stage === 'paying') {
      if (expired)
        dispatch(id, { type: 'NOT_PAID', failure: 'expired', at: now() })
      else askForPayment(account, invoice)
    }
    return POLL.claim
  }

  async function stepDeposit(swap: Swap) {
    const { id, board } = swap

    if (board) {
      const sent = await read(wallet.findBoard(board.startedAt))
      if (sent) dispatch(id, { type: 'BOARDED', sent })
      else if (moving) return POLL.payout
      else dispatch(id, { type: 'BOARD_FAILED' })
      return POLL.claim
    }

    const { confirmed, pending } = await read(wallet.getDeposit())
    const { minBoard, maxVtxo } = await read(wallet.getLimits())
    const total = confirmed + pending

    async function getMissing() {
      if (total === 0) return 0
      if (total === refusedDeposit.sats) return refusedDeposit.missing
      if (total >= minBoard) return 0
      const feeRate = await read(wallet.getFeeRate())
      return getMissingDeposit(total, minBoard, feeRate)
    }

    const missing = await getMissing()
    dispatch(id, {
      type: 'DEPOSIT_SEEN',
      deposit: { confirmed, pending, missing }
    })
    if (missing > 0 || confirmed < minBoard || moving) return POLL.deposit

    const isOver = maxVtxo > 0 && confirmed > maxVtxo
    const started = {
      type: 'BOARD_STARTED',
      total: isOver || pending > 0 ? null : confirmed,
      at: now()
    } as const
    if (!dispatch(id, started)) return 0
    try {
      const sent = await move(
        wallet.board(isOver ? maxVtxo : null),
        TIMEOUT.board
      )
      dispatch(id, { type: 'BOARDED', sent })
    } catch (error) {
      // Anything else is not clear: the next step looks for the transaction
      if (!(error instanceof Error) || !isUnderMinBoard(error.message))
        throw error
      const feeRate = await read(wallet.getFeeRate()).catch(() => null)
      refusedDeposit = {
        sats: total,
        missing: getMissingDeposit(total, minBoard, feeRate)
      }
      dispatch(id, { type: 'BOARD_FAILED' })
    }
    return 0
  }

  async function stepBoard(
    swap: Swap,
    sent: NonNullable<NonNullable<Swap['board']>['sent']>
  ) {
    await sync()
    const state = await read(wallet.getBoardState(sent.vtxoId))
    const maxLooks = state === 'missing' ? MAX_BOARD_MISSES : MAX_SPENT_LOOKS
    boardMisses = state === 'pending' ? 0 : boardMisses + 1
    const isLast = boardMisses >= maxLooks

    // After days with the app closed the sats can be there in another piece,
    // and in the end what is there is what there is
    const takesAll = state === 'ready' || (state === 'spent' && isLast)
    const expected = takesAll ? 1 : getExpectedArrival(sent.sats)
    // Also while it is pending: another phone with the same phrase can have
    // moved the deposit first, and then this board never confirms
    const arrived = await findArrival(swap, expected)
    if (!arrived && !isLast) return POLL.board

    boardMisses = 0
    if (!arrived) dispatch(swap.id, { type: 'BOARD_LOST' })
    return arrived ? 0 : POLL.board
  }

  /** How a payout that started ended. `null` when it can be tried again */
  async function findPayout({ target, payout }: Swap) {
    if (!payout || payout.startedAt === null) return null

    if (payout.invoice) {
      const send = await read(
        wallet.getLightningSend(payout.invoice.paymentHash)
      )
      return send.state === 'none' ? null : send
    }

    if (target.type !== 'address') return null
    const send = await read(
      wallet.findOnchainSend(target.address, payout.startedAt)
    )
    if (send) return send.state === 'none' ? null : send
    // Without a record, sats that are still here did not leave
    const { held } = await read(wallet.getBalance())
    return held > 0 ? null : ({ state: 'pending' } as const)
  }

  /** What to send, or `null` when something has to happen first */
  async function preparePayout(swap: Swap) {
    const { id, target, funded } = swap
    await sync()
    const { held, renewing } = await read(wallet.getBalance())
    // All the sats leave together, so the ones that are being renewed first
    // have to come back
    const isWaiting = renewing > 0 && held < getExpectedArrival(funded ?? 0)
    if (held <= 0 || isWaiting) return null

    if (target.type === 'address') {
      const quote = await read(wallet.quoteOnchainSend(target.address))
      return {
        held,
        ...quote,
        isWorthIt: quote.sats >= MIN_ONCHAIN_PAYOUT,
        send: () =>
          move(wallet.sendOnchain(target.address), TIMEOUT.onchain).then(
            (proof) => ({ state: 'paid', proof }) as const
          )
      }
    }

    const sats = await read(wallet.getMaxLightningSend(held))
    if (sats <= 0) return { held, sats, fee: held, isWorthIt: false }

    // The invoice asks for exactly what can be sent. An old one is only left
    // behind here, where it is known that it was not paid.
    const current = swap.payout?.invoice
    const canReuse =
      current &&
      swap.payout?.sats === sats &&
      now() < current.expiresAt - EXPIRY_MARGIN
    const account = getAccount(swap)
    if (!canReuse && !account) return null
    const invoice =
      canReuse || !account ? current : await read(account.createInvoice(sats))
    if (!invoice) {
      if (!isCurrent(swap)) return null
      dispatch(id, { type: 'PROBLEM_FOUND', problem: { type: 'notSent' } })
      return null
    }
    if (!canReuse && isCurrent(swap))
      dispatch(id, { type: 'INVOICE_CREATED', invoice, sats })

    return {
      held,
      sats,
      fee: held - sats,
      isWorthIt: true,
      send: () => move(wallet.payInvoice(invoice.bolt11), TIMEOUT.lightning)
    }
  }

  async function stepPayout(swap: Swap) {
    const { id } = swap

    if (isSending(swap)) {
      const payout = await findPayout(swap)
      if (payout?.state === 'paid') {
        dispatch(id, { type: 'SENT', proof: payout.proof, at: now() })
        return 0
      }
      // Still out, or the call that sends it did not come back yet
      if (payout || moving) {
        await sync()
        return POLL.payout
      }
      dispatch(id, { type: 'SEND_FAILED' })
      const failures = swap.failedSends + 1
      // The last one needs the user, not another pause
      return failures < MAX_FAILED_SENDS ? getRetryDelay(failures) : 0
    }

    if (moving) return POLL.payout
    if (swap.failedSends >= MAX_FAILED_SENDS) {
      dispatch(id, { type: 'PROBLEM_FOUND', problem: { type: 'notSent' } })
      return null
    }

    const payout = await preparePayout(swap)
    if (!payout) return POLL.payout
    if (!isCurrent(swap)) return 0
    const { held, sats, fee, send } = payout
    if (!payout.isWorthIt || !send) {
      dispatch(id, {
        type: 'PROBLEM_FOUND',
        problem: { type: 'tooSmall', sats: held }
      })
      return null
    }
    if (fee > held * swap.maxFeeRate) {
      const problem = { type: 'fee', fee, sats: held } as const
      dispatch(id, { type: 'PROBLEM_FOUND', problem })
      return null
    }

    const started = {
      type: 'SEND_STARTED',
      held,
      sats,
      fee,
      at: now()
    } as const
    if (!dispatch(id, started)) return 0
    const result = await send()
    if (result.state === 'paid')
      dispatch(id, { type: 'SENT', proof: result.proof, at: now() })
    return result.state === 'paid' ? 0 : POLL.payout
  }

  /**
   * Does the next thing of the swap. Resolves with the milliseconds until the
   * following one, or `null` when there is nothing to do until something else
   * changes the swap.
   */
  async function step(): Promise<number | null> {
    const swap = load()
    if (!swap || isFinished(swap) || swap.problem) return null

    switch (swap.stage) {
      case 'created':
      case 'paying':
      case 'claiming':
        return swap.invoice ? stepPayment(swap, swap.invoice) : null
      case 'depositing':
        return stepDeposit(swap)
      case 'boarding':
        return swap.board?.sent ? stepBoard(swap, swap.board.sent) : null
      case 'sending':
        return stepPayout(swap)
      default:
        return null
    }
  }

  let isRunning = false
  let failures = 0
  /** Ends the current pause before its time */
  let skipPause: (() => void) | undefined

  function pause(milliseconds: number) {
    return Promise.race([
      sleep(milliseconds),
      new Promise<void>((resolve) => {
        skipPause = resolve
      })
    ])
  }

  /** Runs until the swap ends or needs the user. Safe to call at any time */
  async function run() {
    skipPause?.()
    if (isRunning) return
    isRunning = true

    let delay: number | null = 0
    while (delay !== null) {
      try {
        // Each step starts from what the one before saved
        // oxlint-disable-next-line no-await-in-loop
        delay = await step()
        failures = 0
        onStep?.(null)
      } catch (error) {
        failures++
        delay = getRetryDelay(failures)
        onStep?.(error)
      }
      // oxlint-disable-next-line no-await-in-loop
      if (delay !== null) await pause(delay)
    }
    isRunning = false
  }

  return { dispatch, run, step }
}

export { createSwapEngine }
