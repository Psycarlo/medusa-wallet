import type { SwapFailure, SwapInvoice } from '@/machines/swap'
import type { PaymentState } from '@/types/transaction'

import type { SwapLimits } from './limits'

/** What is known about a payment that the swap wallet was asked to make */
type SendState =
  | { state: 'paid'; proof: string | null }
  | { state: 'pending' }
  /** Nothing left the wallet, or it came back */
  | { state: 'none' }

type ClaimState =
  /** Nobody paid the invoice yet */
  | 'waiting'
  /** Paid, the wallet is taking the sats */
  | 'claiming'
  | 'settled'
  /** The wallet does not have this invoice: claimed before, or dropped */
  | 'unknown'

type BoardState =
  /** Not confirmed yet, or being renewed */
  | 'pending'
  | 'ready'
  /** Already renewed: the balance has the sats, this piece does not */
  | 'spent'
  /** The transaction was dropped */
  | 'missing'

type SwapBalance = {
  /** Sats that can be sent now */
  held: number
  /** Being exchanged for new ones before they expire, back in a moment */
  renewing: number
}

type Board = { vtxoId: string; txid: string; sats: number }

/** The Ark wallet on the phone, see `swaps/bark.ts` */
interface SwapWallet {
  sync: () => Promise<void>
  getBalance: () => Promise<SwapBalance>
  getLimits: () => Promise<SwapLimits>
  /** Of the next boarding transaction, in sat/vB. `null` when unknown */
  getFeeRate: () => Promise<number | null>

  createInvoice: (sats: number, expirySeconds: number) => Promise<SwapInvoice>
  claim: (paymentHash: string) => Promise<ClaimState>

  createDepositAddress: () => Promise<string>
  getDeposit: () => Promise<{ confirmed: number; pending: number }>
  /** Everything that was deposited, up to `max` sats */
  board: (max: number | null) => Promise<Board>
  findBoard: (since: number) => Promise<Board | null>
  getBoardState: (vtxoId: string) => Promise<BoardState>

  /** Most sats of one Lightning payment, leaving enough for its fee */
  getMaxLightningSend: (held: number) => Promise<number>
  payInvoice: (bolt11: string) => Promise<SendState>
  getLightningSend: (paymentHash: string) => Promise<SendState>

  /** What arrives when everything is sent to `address` */
  quoteOnchainSend: (address: string) => Promise<{ sats: number; fee: number }>
  /** Sends everything. Resolves with the txid */
  sendOnchain: (address: string) => Promise<string>
  /** `null` when the wallet has no record of it */
  findOnchainSend: (address: string, since: number) => Promise<SendState | null>
}

type PayAnswer =
  /** Paid, or on its way */
  | { type: 'accepted' }
  /** The server is sure that nothing was paid */
  | { type: 'refused'; failure: SwapFailure }
  /** The connection was lost: it may have been paid */
  | { type: 'unknown' }

/** The LNbits wallet of a swap, see `swaps/lnbits.ts` */
interface SwapAccount {
  /** Answers when the payment ends, so nobody can wait for it */
  pay: (invoice: SwapInvoice) => Promise<PayAnswer>
  /** `null` when the server never heard of the payment */
  getPaymentState: (paymentHash: string) => Promise<PaymentState | null>
  /** `null` when the server refuses to create it */
  createInvoice: (sats: number) => Promise<SwapInvoice | null>
}

export type { BoardState, PayAnswer, SendState, SwapAccount, SwapWallet }
