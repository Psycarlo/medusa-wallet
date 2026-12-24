import type { z } from 'zod'

import { SUPPORTED_FIAT_CURRENCIES } from '@/config/fiat'
import { PAYLINK_DESCRIPTION } from '@/config/paylink'
import type { PaymentSchema, WalletSchema } from '@/schemas/lnbits'
import type { FiatPrices } from '@/types/fiat'
import type { SuccessAction } from '@/types/lnurl'
import type { PaymentState, Transaction } from '@/types/transaction'
import type { Wallet } from '@/types/wallet'

const HAS_TIME_ZONE = /(?:z|[+-]\d{2}:?\d{2})$/i

/** Old LNbits versions send UTC times without saying so */
function toTimestamp(date: string) {
  return new Date(HAS_TIME_ZONE.test(date) ? date : `${date}Z`).getTime()
}

function toWallet(wallet: z.infer<typeof WalletSchema>): Wallet {
  return {
    id: wallet.id,
    name: wallet.name,
    adminkey: wallet.adminkey,
    inkey: wallet.inkey,
    balance: wallet.balance_msat / 1000,
    createdAt: toTimestamp(wallet.created_at),
    color: wallet.extra?.color ?? undefined
  }
}

/** Unknown states count as pending: only the server can call a payment failed */
function toPaymentState(status: string | null | undefined): PaymentState {
  return status === 'success' || status === 'failed' ? status : 'pending'
}

type Extra = z.infer<typeof PaymentSchema>['extra']

function toSuccessAction(extra: Extra): SuccessAction | undefined {
  const { message, description, url } = extra?.success_action ?? {}
  const text = message ?? description ?? ''
  if (url?.startsWith('https://')) return { message: text, url }
  return text ? { message: text } : undefined
}

/** What people wrote. Payments to an address only have a fixed text */
function toNote({ memo, extra }: z.infer<typeof PaymentSchema>) {
  const text = memo?.trim() === PAYLINK_DESCRIPTION ? '' : memo?.trim()
  return extra?.comment?.trim() || text || undefined
}

function toTransaction(payment: z.infer<typeof PaymentSchema>): Transaction {
  return {
    id: payment.payment_hash,
    type: payment.amount > 0 ? 'in' : 'out',
    state: toPaymentState(payment.status),
    sats: Math.abs(payment.amount) / 1000,
    fee: Math.abs(payment.fee) / 1000,
    note: toNote(payment),
    timestamp: toTimestamp(payment.time),
    walletId: payment.wallet_id,
    bolt11: payment.bolt11,
    preimage: payment.preimage ?? undefined,
    successAction: toSuccessAction(payment.extra)
  }
}

/** `{ USD: 1 }` -> `{ usd: 1 }`, without the currencies that have no price */
function toFiatPrices(prices: Record<string, number>): FiatPrices {
  const result: FiatPrices = {}
  for (const currency of SUPPORTED_FIAT_CURRENCIES) {
    const price = prices[currency.toUpperCase()]
    if (price && price > 0) result[currency] = price
  }
  return result
}

export default { toFiatPrices, toPaymentState, toTransaction, toWallet }
