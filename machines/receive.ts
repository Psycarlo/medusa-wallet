/**
 * Receive screen state machine: which payment request is shown.
 *
 *   address ──RECEIVED──▶ paid
 *   address | empty ──INVOICE_CREATED──▶ invoice ──PAID──▶ paid
 *   invoice ──EXPIRED | INVOICE_FAILED | AMOUNT_CLEARED──▶ address | empty
 *   paid ──RESTART──▶ address | empty
 *
 * - `address`: the reusable Lightning address of the default wallet.
 * - `empty`: other wallets have no address, an amount is needed first.
 * - `invoice`: single-use invoice for the requested amount. Once paid or
 *   expired it can't be paid again, so it is never left on screen.
 * - `paid`: the invoice was paid, or something arrived at the address.
 */
type ReceiveInvoice = {
  bolt11: string
  paymentHash: string
  /** Unix time in milliseconds */
  expiresAt: number
}

type ReceiveState = {
  /** Requested amount in sats, 0 when none */
  amount: number
  comment: string
  /** Invoice created for the requested amount */
  invoice: ReceiveInvoice | null
  /** Sats that just arrived */
  received: number | null
}

type ReceiveEvent =
  | { type: 'AMOUNT_SET'; amount: number; comment: string }
  | { type: 'AMOUNT_CLEARED' }
  /** With what it was created for: it may have changed since then */
  | {
      type: 'INVOICE_CREATED'
      invoice: ReceiveInvoice
      amount: number
      comment: string
    }
  | { type: 'INVOICE_FAILED' }
  | { type: 'PAID'; bolt11: string }
  /** At the address: nobody knew how much it would be */
  | { type: 'RECEIVED'; sats: number }
  | { type: 'EXPIRED'; bolt11: string }
  | { type: 'RESTART' }

type ReceiveRequest =
  | { type: 'address' }
  | ({ type: 'invoice' } & ReceiveInvoice)
  | { type: 'empty' }
  | { type: 'paid'; sats: number }

const initialReceiveState: ReceiveState = {
  amount: 0,
  comment: '',
  invoice: null,
  received: null
}

function receiveReducer(
  state: ReceiveState,
  event: ReceiveEvent
): ReceiveState {
  switch (event.type) {
    case 'AMOUNT_SET':
      if (state.received !== null || event.amount <= 0) return state
      // The old invoice asks for another amount
      return {
        ...state,
        amount: event.amount,
        comment: event.comment,
        invoice: null
      }
    case 'INVOICE_CREATED':
      // Something changed while the invoice was being created
      if (state.amount !== event.amount || state.comment !== event.comment)
        return state
      return { ...state, invoice: event.invoice }
    case 'AMOUNT_CLEARED':
    case 'INVOICE_FAILED':
      return { ...state, amount: 0, comment: '', invoice: null }
    case 'PAID':
      // An outdated invoice must not touch the one that replaced it
      if (state.invoice?.bolt11 !== event.bolt11) return state
      return { ...initialReceiveState, received: state.amount }
    case 'RECEIVED':
      // With an amount, the screen waits for something else
      if (state.received !== null || state.amount > 0) return state
      return { ...initialReceiveState, received: event.sats }
    case 'EXPIRED':
      if (state.invoice?.bolt11 !== event.bolt11) return state
      return { ...state, amount: 0, comment: '', invoice: null }
    case 'RESTART':
      return state.received === null ? state : initialReceiveState
  }
}

/** What to show. Only the default wallet has an address */
function getReceiveRequest(
  { received, invoice, amount }: ReceiveState,
  hasAddress: boolean
): ReceiveRequest {
  if (received !== null) return { type: 'paid', sats: received }
  if (invoice) return { type: 'invoice', ...invoice }
  // An invoice is being created: the address asks for any amount
  if (hasAddress && amount === 0) return { type: 'address' }
  return { type: 'empty' }
}

export type { ReceiveEvent, ReceiveState }
export { getReceiveRequest, initialReceiveState, receiveReducer }
