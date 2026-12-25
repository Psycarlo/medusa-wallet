import { onlineManager } from '@tanstack/react-query'

import { ApiError } from '@/api/http'
import type { TranslationKey } from '@/locales'

/** Reasons given by LNbits, always in English */
const REASONS: [pattern: RegExp, key: TranslationKey][] = [
  [/invalid credentials/i, 'errors.credentials'],
  [/username already (?:exists|taken)/i, 'errors.usernameTaken'],
  [/email already (?:exists|taken)/i, 'errors.emailTaken'],
  [/invalid username/i, 'errors.usernameInvalid'],
  [/invalid email/i, 'errors.emailInvalid'],
  [/account creation is disabled/i, 'errors.signUpDisabled'],
  [/too many login attempts|rate limit/i, 'errors.tooManyAttempts'],
  [/user is not activated/i, 'errors.notActivated'],
  [/insufficient balance|must reserve/i, 'errors.balance'],
  [/already (?:been )?paid/i, 'errors.alreadyPaid'],
  [/expired/i, 'errors.invoiceExpired'],
  // One that failed stays failed, also for the other wallets of the server
  [/retrying is not possible|payment already exists/i, 'errors.invoiceFailed'],
  [/no route|route_not_found|unable to find a path/i, 'errors.noRoute']
]

const CODES: Record<ApiError['code'], TranslationKey> = {
  network: 'errors.network',
  unauthorized: 'errors.unauthorized',
  server: 'errors.server',
  invalid: 'errors.answer'
}

/**
 * Why a Lightning address can't be paid, when the address itself can be the
 * reason. `null` when the phone is what has no connection.
 */
export function getAddressErrorKey(error: unknown) {
  if (!(error instanceof ApiError)) return null
  if (error.code === 'network')
    return onlineManager.isOnline() ? 'errors.addressNotAnswering' : null
  // Servers say it with a 404, or with a reason in their own words
  const isServerProblem = (error.httpStatus ?? 0) >= 500
  return isServerProblem ? null : 'errors.addressNotFound'
}

/** What to tell the user about something that failed */
export function getErrorKey(error: unknown): TranslationKey {
  if (!(error instanceof ApiError)) return 'errors.unknown'

  const { code, detail } = error
  const reason = detail && REASONS.find(([pattern]) => pattern.test(detail))
  return reason ? reason[1] : CODES[code]
}
