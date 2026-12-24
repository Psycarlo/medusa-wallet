import { z } from 'zod'

import type { SupportedFiatCurrencies } from '@/config/fiat'
import {
  PAYLINK_COMMENT_CHARS,
  PAYLINK_DESCRIPTION,
  PAYLINK_MAX,
  PAYLINK_MIN
} from '@/config/paylink'
import {
  AuthSchema,
  FeeReserveSchema,
  HealthSchema,
  PaylinkSchema,
  PaymentSchema,
  PaymentsPageSchema,
  PaymentStatusSchema,
  RateSchema,
  UserSchema,
  WalletSchema
} from '@/schemas/lnbits'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'
import type { SuccessAction } from '@/types/lnurl'
import type { Paylink } from '@/types/paylink'
import type { PaymentState, Transaction } from '@/types/transaction'
import type { User, Wallet } from '@/types/wallet'
import parse from '@/utils/parse'
import { generateRandomAddress } from '@/utils/random'
import { normalizeBaseUrl } from '@/utils/url'

import { ApiError, request } from './http'

function getBaseUrl() {
  return normalizeBaseUrl(useSettingsStore.getState().lnbitsUrl)
}

function api(path: string) {
  return `${getBaseUrl()}${path}`
}

function walletKey(key: string) {
  return { 'x-api-key': key }
}

// Endpoints of the account (wallet create and delete) want the access token
// since LNbits v1. Older versions want the admin key, so both are sent.
function accountToken(accessToken = useAuthStore.getState().accessToken) {
  return {
    Authorization: `Bearer ${accessToken}`,
    Cookie: `cookie_access_token=${accessToken}`
  }
}

async function register(username: string, email: string, password: string) {
  const { access_token: accessToken } = await request(
    api('/api/v1/auth/register'),
    {
      schema: AuthSchema,
      method: 'POST',
      body: {
        username,
        ...(email && { email }),
        password,
        password_repeat: password
      }
    }
  )

  // The account works without a Lightning address, so failing to create it
  // must not leave the user outside. Receive offers to create it later.
  try {
    const { wallets } = await getUser(accessToken)
    if (wallets[0]) await createPaylink(wallets[0].adminkey)
  } catch {
    //
  }

  return accessToken
}

async function login(username: string, password: string) {
  const { access_token: accessToken } = await request(api('/api/v1/auth'), {
    schema: AuthSchema,
    method: 'POST',
    body: { username, password }
  })
  return accessToken
}

async function getUser(accessToken?: string): Promise<User> {
  const user = await request(api('/api/v1/auth'), {
    schema: UserSchema,
    headers: accountToken(accessToken)
  })

  return {
    id: user.id,
    username: user.username ?? '',
    email: user.email ?? '',
    // Oldest first: the first one is the default wallet
    wallets: user.wallets
      .map(parse.toWallet)
      .sort((a, b) => a.createdAt - b.createdAt)
  }
}

async function createPaylink(adminkey: string) {
  await request(api('/lnurlp/api/v1/links'), {
    schema: PaylinkSchema,
    method: 'POST',
    headers: walletKey(adminkey),
    body: {
      description: PAYLINK_DESCRIPTION,
      min: PAYLINK_MIN,
      max: PAYLINK_MAX,
      username: generateRandomAddress(),
      comment_chars: PAYLINK_COMMENT_CHARS
    }
  })
}

/** Lightning address of a wallet, `null` when it has none */
async function getPaylink(inkey: string): Promise<Paylink | null> {
  const links = await request(api('/lnurlp/api/v1/links'), {
    schema: z.array(z.unknown()),
    headers: walletKey(inkey)
  })

  for (const link of links) {
    // One link that can't be read must not hide the others
    const { data } = PaylinkSchema.safeParse(link)
    if (data?.username)
      return { username: data.username, lnurl: data.lnurl ?? null }
  }
  return null
}

async function getRate(fiat: SupportedFiatCurrencies) {
  const { rate } = await request(api(`/api/v1/rate/${fiat}`), {
    schema: RateSchema
  })
  return rate
}

type PaymentsQuery = {
  limit: number
  offset?: number
  /** `ended` is everything but `pending` */
  status?: 'pending' | 'success' | 'ended'
  direction?: Transaction['type']
  /** The server also looks in other fields, so results need a second look */
  search?: string
  /** Unix milliseconds */
  from?: number
  /** Unix milliseconds */
  to?: number
}

/** Payments of a wallet, newest first */
async function getPayments(
  inkey: string,
  { limit, offset = 0, status, direction, search, from, to }: PaymentsQuery
) {
  const url = new URL(api('/api/v1/payments/paginated'))
  url.searchParams.set('sortby', 'time')
  url.searchParams.set('direction', 'desc')
  url.searchParams.set('limit', String(limit))
  url.searchParams.set('offset', String(offset))
  if (status === 'ended') url.searchParams.set('status[ne]', 'pending')
  else if (status) url.searchParams.set('status', status)
  if (direction)
    url.searchParams.set(direction === 'in' ? 'amount[gt]' : 'amount[lt]', '0')
  if (search) url.searchParams.set('search', search)
  if (from) url.searchParams.set('time[ge]', new Date(from).toISOString())
  if (to) url.searchParams.set('time[lt]', new Date(to).toISOString())

  const { data } = await request(url.toString(), {
    schema: PaymentsPageSchema,
    headers: walletKey(inkey)
  })

  return data.map(parse.toTransaction)
}

/** `null` when the server does not know the payment */
async function getPaymentState(
  paymentHash: string,
  key: string
): Promise<PaymentState | null> {
  try {
    const { paid, status, details } = await request(
      api(`/api/v1/payments/${paymentHash}`),
      { schema: PaymentStatusSchema, headers: walletKey(key) }
    )
    if (paid) return 'success'
    return parse.toPaymentState(status ?? details?.status)
  } catch (error) {
    if (error instanceof ApiError && error.httpStatus === 404) return null
    throw error
  }
}

/** Payment of the wallet that `inkey` belongs to */
async function getPayment(paymentHash: string, inkey: string) {
  const { details } = await request(api(`/api/v1/payments/${paymentHash}`), {
    schema: PaymentStatusSchema,
    headers: walletKey(inkey)
  })
  if (!details) throw new ApiError('invalid')
  return parse.toTransaction(details)
}

/** Highest routing fee LNbits holds back for an invoice, in sats */
async function getFeeReserve(bolt11: string) {
  const { fee_reserve: feeReserve } = await request(
    api(`/api/v1/payments/fee-reserve?invoice=${encodeURIComponent(bolt11)}`),
    { schema: FeeReserveSchema }
  )
  return Math.ceil(feeReserve / 1000)
}

async function createInvoice(amount: number, inkey: string, memo?: string) {
  const invoice = await request(api('/api/v1/payments'), {
    schema: PaymentSchema.pick({ bolt11: true, payment_hash: true }),
    method: 'POST',
    headers: walletKey(inkey),
    body: { out: false, unit: 'sat', amount, ...(memo && { memo }) }
  })
  return { bolt11: invoice.bolt11, paymentHash: invoice.payment_hash }
}

/** Kept with a payment, to know later what it was */
type PaymentNotes = {
  comment?: string
  /** What the recipient says once it is paid */
  successAction?: SuccessAction
}

/** With the names that LNbits gives them in its own payments */
function toExtra({ comment, successAction }: PaymentNotes) {
  return {
    ...(comment && { comment }),
    ...(successAction && {
      success_action: successAction.url
        ? {
            tag: 'url',
            description: successAction.message,
            url: successAction.url
          }
        : { tag: 'message', message: successAction.message }
    })
  }
}

/**
 * Asks LNbits to pay an invoice. LNbits answers `pending` after some seconds
 * when the recipient holds the payment. Asking twice for the same invoice is
 * safe: the server refuses to pay it again.
 */
async function payInvoice(
  bolt11: string,
  adminkey: string,
  notes: PaymentNotes = {}
) {
  const payment = await request(api('/api/v1/payments'), {
    schema: PaymentSchema,
    method: 'POST',
    headers: walletKey(adminkey),
    // Longer than the server waits for the recipient
    timeout: 60_000,
    body: { out: true, bolt11, extra: toExtra(notes) }
  })
  return parse.toPaymentState(payment.status)
}

async function createWallet(name: string, adminkey: string) {
  const wallet = await request(api('/api/v1/wallet'), {
    schema: WalletSchema,
    method: 'POST',
    headers: { ...accountToken(), ...walletKey(adminkey) },
    body: { name }
  })
  return parse.toWallet(wallet)
}

type WalletChanges = Partial<Pick<Wallet, 'name' | 'color'>>

async function updateWallet(changes: WalletChanges, adminkey: string) {
  const wallet = await request(api('/api/v1/wallet'), {
    schema: WalletSchema,
    method: 'PATCH',
    headers: walletKey(adminkey),
    body: changes
  })
  return parse.toWallet(wallet)
}

async function deleteWallet(walletId: string, adminkey: string) {
  await request(api(`/api/v1/wallet/${walletId}`), {
    schema: z.unknown(),
    method: 'DELETE',
    headers: { ...accountToken(), ...walletKey(adminkey) }
  })
}

/** Throws when there is no LNbits server at `url` */
async function checkServer(url: string) {
  await request(`${normalizeBaseUrl(url)}/api/v1/health`, {
    schema: HealthSchema,
    timeout: 10_000
  })
}

/** Address of the live updates of a wallet */
function getWalletSocketUrl(inkey: string) {
  // `http` becomes `ws` and `https` becomes `wss`
  return api(`/api/v1/ws/${inkey}`).replace(/^http/i, 'ws')
}

export type { PaymentNotes }
export default {
  checkServer,
  createInvoice,
  createPaylink,
  createWallet,
  deleteWallet,
  getFeeReserve,
  getPaylink,
  getPayment,
  getPayments,
  getPaymentState,
  getRate,
  getUser,
  getWalletSocketUrl,
  login,
  payInvoice,
  register,
  updateWallet
}
