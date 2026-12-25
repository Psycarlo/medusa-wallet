/**
 * Swap state machine. The sats always go through the swap wallet, a small Ark
 * wallet on the phone: something fills it, then it pays them out.
 *
 *   from a wallet  created ──PAY_STARTED──▶ paying ──CLAIM_STARTED──▶ claiming
 *                  paying | claiming ──FUNDED──▶ sending
 *                  created | paying | claiming ──NOT_PAID──▶ cancelled
 *
 *   from a deposit depositing ──BOARDED──▶ boarding ──FUNDED──▶ sending
 *                  boarding ──BOARD_LOST──▶ depositing
 *                  depositing ──CANCELLED──▶ cancelled
 *
 *   from the phone sending
 *
 *   in the end     sending ──SENT──▶ done
 *                  sending ──PROBLEM_FOUND──▶ sending, waiting for the user
 *                          ──RETRIED──▶ sending
 *                  sending ──REDIRECTED──▶ sending, somewhere else
 *                          ──CANCELLED──▶ cancelled, the sats stay on the phone
 *
 * `BOARD_STARTED` and `SEND_STARTED` do not change the stage. They are saved
 * before the sats move, so after a crash the engine knows that it has to ask
 * what happened instead of trying again (see `swaps/engine.ts`).
 */
type SwapStage =
  | 'created'
  | 'paying'
  | 'claiming'
  | 'depositing'
  | 'boarding'
  | 'sending'
  | 'done'
  | 'cancelled'

/** Where the sats are before the swap */
type SwapSource =
  /** In the LNbits wallet, arrive with a Lightning payment */
  | 'wallet'
  /** Somewhere else, arrive with a bitcoin transaction */
  | 'deposit'
  /** Already in the swap wallet, left by an earlier swap */
  | 'phone'

/** Where they go */
type SwapTarget = { type: 'address'; address: string } | { type: 'wallet' }

type SwapInvoice = {
  bolt11: string
  paymentHash: string
  /** Unix milliseconds */
  expiresAt: number
}

type SwapDeposit = {
  confirmed: number
  pending: number
  /** Sats to add before the server accepts the deposit, 0 when it is enough */
  missing: number
}

type SwapBoard = {
  /** Unix milliseconds */
  startedAt: number
  /** Sats of the deposit. `null` when some of them stay behind */
  total: number | null
  /** `null` until it is known that the transaction went out */
  sent: { vtxoId: string; txid: string; sats: number } | null
}

type SwapPayout = {
  sats: number
  fee: number
  /** Invoice of the LNbits wallet. `null` when paying to an address */
  invoice: SwapInvoice | null
  /** Unix milliseconds. Not `null` while the sats may have left */
  startedAt: number | null
  /** Txid, or preimage of the invoice. The only thing that proves the payment */
  proof: string | null
}

type SwapProblem =
  /** The network got expensive after the user accepted the fee */
  | { type: 'fee'; fee: number; sats: number }
  /** The fee takes all of it, or almost */
  | { type: 'tooSmall'; sats: number }
  /** Tried several times, nothing left the phone */
  | { type: 'notSent' }

type SwapFailure = 'balance' | 'noRoute' | 'refused' | 'expired'

type Swap = {
  id: string
  /** Who started it (see `getAccountId`) */
  accountId: string
  /** LNbits wallet that pays or receives */
  walletId: string
  source: SwapSource
  target: SwapTarget
  /** Sats the user asked to move */
  sats: number
  /** Highest share of the payout that the user agreed to lose in fees */
  maxFeeRate: number
  createdAt: number
  finishedAt: number | null
  stage: SwapStage
  /** Sats on the phone before the swap */
  heldBefore: number
  /** Sats on the phone when the payout started, all of them are sent */
  funded: number | null
  /** From `wallet`: the invoice of the swap wallet */
  invoice: SwapInvoice | null
  /** From `deposit` */
  depositAddress: string | null
  deposit: SwapDeposit | null
  board: SwapBoard | null
  payout: SwapPayout | null
  /** Payouts that failed in a row */
  failedSends: number
  /** What the user has to decide. The engine waits while there is one */
  problem: SwapProblem | null
  /** Why nothing was swapped */
  failure: SwapFailure | null
}

type SwapEvent =
  | { type: 'PAY_STARTED' }
  | { type: 'CLAIM_STARTED' }
  | { type: 'NOT_PAID'; failure: SwapFailure; at: number }
  | { type: 'DEPOSIT_SEEN'; deposit: SwapDeposit }
  | { type: 'BOARD_STARTED'; total: number | null; at: number }
  | { type: 'BOARD_FAILED' }
  | { type: 'BOARDED'; sent: NonNullable<SwapBoard['sent']> }
  | { type: 'BOARD_LOST' }
  | { type: 'FUNDED'; sats: number }
  | { type: 'INVOICE_CREATED'; invoice: SwapInvoice; sats: number }
  | {
      type: 'SEND_STARTED'
      held: number
      sats: number
      fee: number
      at: number
    }
  | { type: 'SEND_FAILED' }
  | { type: 'SENT'; proof: string | null; at: number }
  | { type: 'PROBLEM_FOUND'; problem: SwapProblem }
  | { type: 'RETRIED' }
  | {
      type: 'REDIRECTED'
      target: SwapTarget
      accountId: string
      walletId: string
    }
  | { type: 'CANCELLED'; at: number }

type NewSwap = Pick<
  Swap,
  | 'id'
  | 'accountId'
  | 'walletId'
  | 'source'
  | 'target'
  | 'sats'
  | 'maxFeeRate'
  | 'createdAt'
  | 'heldBefore'
> &
  Partial<Pick<Swap, 'invoice' | 'depositAddress'>>

const FIRST_STAGES: Record<SwapSource, SwapStage> = {
  wallet: 'created',
  deposit: 'depositing',
  phone: 'sending'
}

function createSwap(swap: NewSwap): Swap {
  return {
    invoice: null,
    depositAddress: null,
    ...swap,
    stage: FIRST_STAGES[swap.source],
    finishedAt: null,
    funded: swap.source === 'phone' ? swap.heldBefore : null,
    deposit: null,
    board: null,
    payout: null,
    failedSends: 0,
    problem: null,
    failure: null
  }
}

/** The payout may be out: nothing about it can change until that is known */
function isSending({ stage, payout }: Swap) {
  return stage === 'sending' && !!payout && payout.startedAt !== null
}

function isSameTarget(a: SwapTarget, b: SwapTarget) {
  if (a.type === 'address' && b.type === 'address')
    return a.address === b.address
  return a.type === b.type
}

/** It is looked at every few seconds, and almost always it is the same */
function isSameDeposit(a: SwapDeposit | null, b: SwapDeposit) {
  return (
    a?.confirmed === b.confirmed &&
    a.pending === b.pending &&
    a.missing === b.missing
  )
}

/** The fee can move a bit more until the payout without asking again */
function getAcceptedRate(problem: SwapProblem) {
  return problem.type === 'fee' ? (problem.fee / problem.sats) * 1.2 : 0
}

function swapReducer(swap: Swap, event: SwapEvent): Swap {
  const { stage, deposit, board, payout } = swap

  switch (event.type) {
    case 'PAY_STARTED':
      return stage === 'created' ? { ...swap, stage: 'paying' } : swap
    case 'CLAIM_STARTED':
      return stage === 'paying' ? { ...swap, stage: 'claiming' } : swap
    case 'NOT_PAID':
      if (stage !== 'created' && stage !== 'paying' && stage !== 'claiming')
        return swap
      return {
        ...swap,
        stage: 'cancelled',
        failure: event.failure,
        finishedAt: event.at
      }

    case 'DEPOSIT_SEEN':
      if (stage !== 'depositing' || isSameDeposit(deposit, event.deposit))
        return swap
      return { ...swap, deposit: event.deposit }
    case 'BOARD_STARTED':
      if (stage !== 'depositing' || board) return swap
      return {
        ...swap,
        board: { startedAt: event.at, total: event.total, sent: null }
      }
    case 'BOARD_FAILED':
      return stage === 'depositing' ? { ...swap, board: null } : swap
    case 'BOARDED':
      if (stage !== 'depositing' || !board) return swap
      return {
        ...swap,
        stage: 'boarding',
        board: { ...board, sent: event.sent }
      }
    case 'BOARD_LOST':
      if (stage !== 'boarding') return swap
      return { ...swap, stage: 'depositing', board: null, deposit: null }

    case 'FUNDED':
      if (stage !== 'paying' && stage !== 'claiming' && stage !== 'boarding')
        return swap
      return { ...swap, stage: 'sending', funded: event.sats }

    case 'INVOICE_CREATED':
      if (stage !== 'sending' || isSending(swap)) return swap
      return {
        ...swap,
        payout: {
          sats: event.sats,
          fee: 0,
          invoice: event.invoice,
          startedAt: null,
          proof: null
        }
      }
    case 'SEND_STARTED':
      if (stage !== 'sending' || swap.problem || isSending(swap)) return swap
      // Without it nobody could ask later how the payment ended
      if (swap.target.type === 'wallet' && !payout?.invoice) return swap
      return {
        ...swap,
        funded: event.held,
        payout: {
          sats: event.sats,
          fee: event.fee,
          invoice: payout?.invoice ?? null,
          startedAt: event.at,
          proof: null
        }
      }
    case 'SEND_FAILED':
      if (!payout || !isSending(swap)) return swap
      return {
        ...swap,
        payout: { ...payout, startedAt: null },
        failedSends: swap.failedSends + 1
      }
    case 'SENT':
      if (!payout || !isSending(swap)) return swap
      return {
        ...swap,
        stage: 'done',
        payout: { ...payout, proof: event.proof },
        finishedAt: event.at
      }

    case 'PROBLEM_FOUND':
      if (stage !== 'sending' || isSending(swap)) return swap
      return { ...swap, problem: event.problem }
    case 'RETRIED':
      if (!swap.problem) return swap
      return {
        ...swap,
        problem: null,
        failedSends: 0,
        maxFeeRate: Math.max(swap.maxFeeRate, getAcceptedRate(swap.problem))
      }
    case 'REDIRECTED':
      if (!canRedirect(swap)) return swap
      return {
        ...swap,
        problem: null,
        failedSends: 0,
        payout: null,
        target: event.target,
        // Whoever sends them somewhere else finishes the swap
        accountId: event.accountId,
        walletId: event.walletId
      }
    case 'CANCELLED':
      if (!canCancel(swap)) return swap
      return {
        ...swap,
        stage: 'cancelled',
        problem: null,
        finishedAt: event.at
      }
  }
}

/** The sats are on the phone and nothing sends them yet */
function canRedirect(swap: Swap) {
  return swap.stage === 'sending' && !isSending(swap)
}

/** Only while the sats are surely not moving */
function canCancel(swap: Swap) {
  return (swap.stage === 'depositing' && !swap.board) || canRedirect(swap)
}

function isFinished({ stage }: Swap) {
  return stage === 'done' || stage === 'cancelled'
}

/** Sats of a deposit that were seen, confirmed or not */
function getDepositSats({ deposit }: Swap) {
  return deposit ? deposit.confirmed + deposit.pending : 0
}

/** Nothing else to send: what was seen is enough, it only has to confirm */
function isDepositEnough(swap: Swap) {
  return getDepositSats(swap) > 0 && swap.deposit?.missing === 0
}

/** Sats that arrived, or that are on the way. A deposit can be of any amount */
function getSwapSats({ stage, sats, board, payout }: Swap) {
  if (stage === 'done' && payout) return payout.sats
  return board?.sent ? (board.total ?? board.sent.sats) : sats
}

/** Fees that are known so far. LNbits charges for its own payment apart */
function getSwapFees({
  source,
  sats,
  heldBefore,
  funded,
  board,
  payout
}: Swap) {
  const arrived = funded === null ? null : funded - heldBefore
  // Boarded sats and paid sats can lose something on the way to the phone
  const sent = source === 'wallet' ? sats : (board?.sent?.sats ?? arrived)
  // Without a total, what the miners took can't be told apart from the rest
  const miners =
    board?.sent && board.total !== null ? board.total - board.sent.sats : 0
  const arrival =
    arrived === null || sent === null ? 0 : Math.max(0, sent - arrived)

  return miners + arrival + (payout?.fee ?? 0)
}

export type {
  Swap,
  SwapEvent,
  SwapFailure,
  SwapInvoice,
  SwapSource,
  SwapStage,
  SwapTarget
}
export {
  canCancel,
  canRedirect,
  createSwap,
  getDepositSats,
  isDepositEnough,
  getSwapFees,
  getSwapSats,
  isFinished,
  isSameTarget,
  isSending,
  swapReducer
}
