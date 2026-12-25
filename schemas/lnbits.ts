import { z } from 'zod'

export const AuthSchema = z.object({
  access_token: z.jwt()
})

export const WalletSchema = z.object({
  id: z.string(),
  name: z.string(),
  adminkey: z.string(),
  inkey: z.string(),
  balance_msat: z.number(),
  created_at: z.string(),
  extra: z.object({ color: z.string().nullish() }).nullish()
})

export const UserSchema = z.object({
  id: z.string(),
  email: z.string().nullish(),
  username: z.string().nullish(),
  wallets: z.array(WalletSchema).default([])
})

const SuccessActionSchema = z.object({
  message: z.string().nullish(),
  description: z.string().nullish(),
  url: z.string().nullish()
})

export const PaymentSchema = z.object({
  status: z.string(),
  /** Millisats, negative for outgoing payments */
  amount: z.number(),
  /** Millisats */
  fee: z.number(),
  memo: z.string().nullish(),
  time: z.string(),
  bolt11: z.string(),
  payment_hash: z.string(),
  wallet_id: z.string(),
  preimage: z.string().nullish(),
  /** Extensions write what they want in here */
  extra: z
    .object({
      comment: z.string().nullish(),
      success_action: SuccessActionSchema.nullish().catch(null)
    })
    .nullish()
    .catch(null)
})

export const PaymentsPageSchema = z.object({
  data: z.array(PaymentSchema)
})

export const PaymentStatusSchema = z.object({
  paid: z.boolean(),
  status: z.string().nullish(),
  details: PaymentSchema.nullish()
})

export const FeeReserveSchema = z.object({
  /** Millisats */
  fee_reserve: z.number()
})

export const RateSchema = z.object({
  /** Sats per unit of fiat */
  rate: z.number().positive()
})

export const HealthSchema = z.object({
  server_time: z.number()
})

/** Messages of `/api/v1/ws/{inkey}` */
export const WalletMessageSchema = z.object({
  payment: z.object({
    payment_hash: z.string(),
    /** Millisats, negative for outgoing payments */
    amount: z.number(),
    status: z.string()
  })
})

export const PaylinkSchema = z.object({
  id: z.string(),
  username: z.string().nullish(),
  lnurl: z.string().nullish()
})
