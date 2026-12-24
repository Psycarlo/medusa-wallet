import { ApiError } from '@/api/http'
import lnbits from '@/api/lnbits'
import { isRefused } from '@/api/pay'
import { t } from '@/locales'
import type { SwapFailure } from '@/machines/swap'
import type { Wallet } from '@/types/wallet'
import { decodeBolt11 } from '@/utils/bolt11'
import { getErrorKey } from '@/utils/errors'

import type { SwapAccount } from './types'

function getFailure(error: ApiError): SwapFailure {
  switch (getErrorKey(error)) {
    case 'errors.balance':
      return 'balance'
    case 'errors.noRoute':
      return 'noRoute'
    default:
      return 'refused'
  }
}

/** The LNbits side of a swap */
function createSwapAccount({ inkey, adminkey }: Wallet): SwapAccount {
  return {
    pay: async ({ bolt11 }) => {
      try {
        const state = await lnbits.payInvoice(bolt11, adminkey, {
          comment: t('swap.notes.toOnchain')
        })
        return state === 'failed'
          ? { type: 'refused', failure: 'noRoute' }
          : { type: 'accepted' }
      } catch (error) {
        return error instanceof ApiError && isRefused(error)
          ? { type: 'refused', failure: getFailure(error) }
          : { type: 'unknown' }
      }
    },
    getPaymentState: (paymentHash) =>
      lnbits.getPaymentState(paymentHash, inkey),
    createInvoice: async (sats) => {
      try {
        const { bolt11, paymentHash } = await lnbits.createInvoice(
          sats,
          inkey,
          t('swap.notes.toLightning')
        )
        const invoice = decodeBolt11(bolt11)
        // Paying another amount would leave sats behind, or fail
        const isRight =
          invoice?.amountMsat === sats * 1000 &&
          invoice.paymentHash === paymentHash
        return isRight
          ? { bolt11, paymentHash, expiresAt: invoice.expiresAt }
          : null
      } catch (error) {
        if (error instanceof ApiError && isRefused(error)) return null
        throw error
      }
    }
  }
}

export { createSwapAccount }
