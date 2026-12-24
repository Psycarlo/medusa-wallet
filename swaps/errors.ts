import type { TranslationKey } from '@/locales'

import { parseReceiveLimit } from './limits'

type SwapWalletErrorCode =
  /** There is a wallet, and its phrase is gone from the secure storage */
  | 'phraseMissing'
  | 'phraseInvalid'
  /** There are sats, or some are arriving */
  | 'notEmpty'

class SwapWalletError extends Error {
  readonly code: SwapWalletErrorCode

  constructor(code: SwapWalletErrorCode) {
    super(`Swap wallet: ${code}`)
    this.name = 'SwapWalletError'
    this.code = code
  }
}

const REASONS: Record<SwapWalletErrorCode, TranslationKey> = {
  phraseMissing: 'swap.errors.phraseMissing',
  phraseInvalid: 'swap.errors.phraseInvalid',
  notEmpty: 'swap.errors.notEmpty'
}

/** What to tell the user about something that failed in the swap wallet */
function getSwapErrorKey(error: unknown): TranslationKey {
  if (error instanceof SwapWalletError) return REASONS[error.code]
  if (error instanceof Error && parseReceiveLimit(error.message))
    return 'swap.errors.tooMuch'
  return 'swap.errors.server'
}

export { getSwapErrorKey, SwapWalletError }
