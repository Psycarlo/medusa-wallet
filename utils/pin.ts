import { toast } from 'sonner-native'

import { t } from '@/locales'
import { useAuthStore } from '@/store/auth'

import { endSession } from './session'

/**
 * Checks a PIN against the saved one, counting the attempts that are left.
 * Running out of them ends the session.
 */
export function verifyPin(pin: string) {
  const { validatePin, decrementPinRetries, resetPinRetries, pinRetries } =
    useAuthStore.getState()

  if (validatePin(pin)) {
    resetPinRetries()
    return true
  }

  if (pinRetries > 1) decrementPinRetries()
  else {
    endSession()
    toast.error(t('pinNoAttempts'))
  }
  return false
}
