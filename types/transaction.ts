import type { SuccessAction } from './lnurl'

export type PaymentState = 'pending' | 'success' | 'failed'

export type Transaction = {
  /** Payment hash */
  id: string
  type: 'in' | 'out'
  state: PaymentState
  sats: number
  /** Sats */
  fee: number
  note?: string
  /** Unix milliseconds */
  timestamp: number
  walletId: string
  bolt11: string
  preimage?: string
  /** What the recipient said once it was paid */
  successAction?: SuccessAction
}
