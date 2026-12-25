import { PayCallbackSchema, PayRequestSchema } from '@/schemas/lnurl'
import type { PayRequest, SuccessAction } from '@/types/lnurl'
import { decodeBolt11 } from '@/utils/bolt11'

import { ApiError, request } from './http'

const TIMEOUT = 15_000

/** What an LNURL-pay server (LUD-06, LUD-16) accepts */
async function getPayRequest(url: string): Promise<PayRequest> {
  const data = await request(url, {
    schema: PayRequestSchema,
    timeout: TIMEOUT
  })

  const min = Math.ceil(data.minSendable / 1000)
  const max = Math.floor(data.maxSendable / 1000)
  if (min > max) throw new ApiError('invalid')

  return {
    callback: data.callback,
    min: Math.max(min, 1),
    max,
    maxComment: data.commentAllowed ?? 0,
    description: data.metadata.find(([type]) => type === 'text/plain')?.[1]
  }
}

function toSuccessAction(
  action: { tag: string } & Record<string, unknown>
): SuccessAction | undefined {
  if (action.tag === 'message' && typeof action.message === 'string')
    return { message: action.message }

  if (
    action.tag === 'url' &&
    typeof action.url === 'string' &&
    action.url.startsWith('https://')
  )
    return {
      message: typeof action.description === 'string' ? action.description : '',
      url: action.url
    }

  return undefined
}

/**
 * Invoice of an LNURL-pay server for exactly `sats`. An invoice for another
 * amount is refused: the user only agreed to this one.
 */
async function getInvoice(callback: string, sats: number, comment?: string) {
  const amount = sats * 1000
  const url = new URL(callback)
  url.searchParams.set('amount', String(amount))
  if (comment) url.searchParams.set('comment', comment)

  const data = await request(url.toString(), {
    schema: PayCallbackSchema,
    timeout: TIMEOUT
  })

  const invoice = decodeBolt11(data.pr)
  if (!invoice || invoice.amountMsat !== amount) throw new ApiError('invalid')

  return {
    bolt11: invoice.bolt11,
    successAction: data.successAction
      ? toSuccessAction(data.successAction)
      : undefined
  }
}

export default { getInvoice, getPayRequest }
