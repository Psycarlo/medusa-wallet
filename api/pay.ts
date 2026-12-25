import { PAYMENTS_PAGE_SIZE } from '@/config/payments'
import type { PaymentState, Transaction } from '@/types/transaction'
import type { Wallet } from '@/types/wallet'
import { wait } from '@/utils/time'

import { ApiError } from './http'
import lnbits, { type PaymentNotes } from './lnbits'

const CHECKS = 3
const CHECK_INTERVAL = 2000

/** The server said no, so the sats did not leave */
function isRefused({ code, httpStatus = 0, paymentStatus }: ApiError) {
  if (paymentStatus) return paymentStatus === 'failed'
  return code === 'unauthorized' || (httpStatus >= 400 && httpStatus < 500)
}

/**
 * Pays an invoice and says how it ended. Throws only when it is sure that
 * nothing was paid. The server is asked about the payment before, so without a
 * connection nothing is sent. It is asked again when the connection is lost,
 * and also when it says no: another request for the same invoice can be the
 * reason. `pending` is the answer while nobody knows.
 */
async function payInvoice(
  bolt11: string,
  paymentHash: string,
  wallet: Pick<Wallet, 'adminkey' | 'inkey'>,
  notes?: PaymentNotes
): Promise<PaymentState> {
  const before = await lnbits.getPaymentState(paymentHash, wallet.inkey)
  // `pending` can also be an invoice of the same wallet, which nobody paid yet
  if (before === 'success')
    throw new ApiError('server', { detail: 'Invoice already paid' })

  let failure: ApiError
  try {
    const state = await lnbits.payInvoice(bolt11, wallet.adminkey, notes)
    if (state !== 'failed') return state
    failure = new ApiError('server', { paymentStatus: 'failed' })
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    failure = error
  }
  const refused = isRefused(failure)

  for (let check = 0; check < CHECKS; check++) {
    // One after the other: the payment may need a moment to be there
    // oxlint-disable-next-line no-await-in-loop
    const state = await lnbits
      .getPaymentState(paymentHash, wallet.inkey)
      .catch(() => 'unknown' as const)

    if (state === 'success' || state === 'pending') return state
    if (state === 'failed' || refused) throw failure
    // Still no connection: it may have been paid
    if (state === 'unknown') return 'pending'
    // oxlint-disable-next-line no-await-in-loop
    await wait(CHECK_INTERVAL)
  }

  // The server never heard of this payment. Without an answer to the request
  // it can still be on its way there.
  if (failure.code === 'network') return 'pending'
  throw failure
}

/**
 * Sent payments that did not end, and the ones that ended since the last time.
 * LNbits only looks for the end of a slow one when somebody asks for it, and
 * until then it holds sats for its fee.
 */
async function getPendingPayments(
  inkey: Wallet['inkey'],
  /** The pending ones of the last time */
  before: Transaction[]
) {
  const listed = await lnbits.getPayments(inkey, {
    limit: PAYMENTS_PAGE_SIZE,
    status: 'pending',
    direction: 'out'
  })
  const gone = before.filter(({ id }) => !listed.some((item) => item.id === id))

  const payments = await Promise.all(
    [...listed, ...gone].map(async (payment) => {
      const state = await lnbits
        .getPaymentState(payment.id, inkey)
        .catch(() => 'pending' as const)
      // Old servers forget the payments that failed
      return { ...payment, state: state ?? ('failed' as const) }
    })
  )
  return {
    pending: payments.filter(({ state }) => state === 'pending'),
    ended: payments.filter(({ state }) => state !== 'pending')
  }
}

export { getPendingPayments, isRefused, payInvoice }
