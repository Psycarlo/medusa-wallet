import * as LocalAuthentication from 'expo-local-authentication'

import useT from './useT'

/** `noLock` when the phone opens without asking for anything */
type DeviceAuthResult = 'accepted' | 'rejected' | 'noLock'

/** Asks for whatever unlocks the phone: fingerprint, face, PIN, pattern */
function useDeviceAuth() {
  const t = useT()

  return async (): Promise<DeviceAuthResult> => {
    try {
      const level = await LocalAuthentication.getEnrolledLevelAsync()
      if (level === LocalAuthentication.SecurityLevel.NONE) return 'noLock'

      const { success } = await LocalAuthentication.authenticateAsync({
        promptMessage: t('confirmItsYou'),
        cancelLabel: t('cancel')
      })
      return success ? 'accepted' : 'rejected'
    } catch {
      return 'rejected'
    }
  }
}

export default useDeviceAuth
