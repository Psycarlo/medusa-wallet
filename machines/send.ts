import type { PaymentState } from '@/types/transaction'

/**
 * Pay screen state machine: from an amount to the end of the payment.
 *
 *   amount ──AMOUNT_SET──▶ review ──PAY──▶ paying ──PAID──────▶ paid
 *     ▲                     │  ▲             ├──UNCONFIRMED──▶ pending
 *     └──────EDIT_AMOUNT────┘  │             └──FAILED──▶ failed
 *                              └───RETRY──────────────────┘
 *   pending ──PAID──▶ paid
 *   pending ──FAILED──▶ failed
 *
 * - `amount`: only when the recipient lets the payer choose.
 * - `review`: everything is known, waiting for the user.
 * - `paying`: request sent. There is no way back from here.
 * - `pending`: sent, and nobody knows yet how it ends. Never a failure.
 * - `failed`: the server is sure that nothing was paid.
 */
type SendPhase = 'amount' | 'review' | 'paying' | 'paid' | 'pending' | 'failed'

type SendState = {
  phase: SendPhase
  /** Amount to send in sats, 0 until it is known */
  sats: number
  comment: string
  /** The recipient decided the amount */
  fixedAmount: boolean
}

type SendEvent =
  | { type: 'AMOUNT_SET'; sats: number; comment: string }
  | { type: 'EDIT_AMOUNT' }
  | { type: 'PAY' }
  | { type: 'PAID' }
  | { type: 'UNCONFIRMED' }
  | { type: 'FAILED' }
  | { type: 'RETRY' }

/**
 * A server that does not know a payment this long after it was sent never got
 * it: requests are given up much sooner.
 */
const NEVER_ARRIVED = 90_000

/**
 * What the server says about a pending payment that was sent at `sentAt`.
 * `null` is a payment that it never heard of, `undefined` no answer yet.
 */
function readPaymentState(
  state: PaymentState | null | undefined,
  answeredAt: number,
  sentAt: number
): Extract<SendEvent, { type: 'PAID' | 'FAILED' }> | null {
  if (state === 'success') return { type: 'PAID' }
  const neverArrived = state === null && answeredAt - sentAt > NEVER_ARRIVED
  return state === 'failed' || neverArrived ? { type: 'FAILED' } : null
}

function createSendState(fixedSats: number | null): SendState {
  return {
    phase: fixedSats ? 'review' : 'amount',
    sats: fixedSats ?? 0,
    comment: '',
    fixedAmount: !!fixedSats
  }
}

/** Events that are not allowed in the current phase are ignored */
function sendReducer(state: SendState, event: SendEvent): SendState {
  const { phase } = state

  switch (event.type) {
    case 'AMOUNT_SET':
      if (phase !== 'amount' || event.sats <= 0) return state
      return {
        ...state,
        phase: 'review',
        sats: event.sats,
        comment: event.comment
      }
    case 'EDIT_AMOUNT':
      if (phase !== 'review' || state.fixedAmount) return state
      return { ...state, phase: 'amount' }
    case 'PAY':
      return phase === 'review' ? { ...state, phase: 'paying' } : state
    case 'PAID':
      if (phase !== 'paying' && phase !== 'pending') return state
      return { ...state, phase: 'paid' }
    case 'UNCONFIRMED':
      return phase === 'paying' ? { ...state, phase: 'pending' } : state
    case 'FAILED':
      if (phase !== 'paying' && phase !== 'pending') return state
      return { ...state, phase: 'failed' }
    case 'RETRY':
      return phase === 'failed' ? { ...state, phase: 'review' } : state
  }
}

export type { SendEvent, SendState }
export { createSendState, readPaymentState, sendReducer }
