import * as LocalAuthentication from 'expo-local-authentication'
import { useEffect, useState } from 'react'

import useAppActive from './useAppActive'
import useT from './useT'

/**
 * Fingerprint or face of the owner of the phone. Only the strong ones: the
 * face unlock of many Android phones opens with a photo.
 */
function useBiometrics() {
  const t = useT()
  const active = useAppActive()
  const [available, setAvailable] = useState(false)

  // They can be added or removed in the system settings
  useEffect(() => {
    if (!active) return
    LocalAuthentication.getEnrolledLevelAsync()
      .then((level) =>
        setAvailable(
          level === LocalAuthentication.SecurityLevel.BIOMETRIC_STRONG
        )
      )
      .catch(() => setAvailable(false))
  }, [active])

  async function authenticate() {
    try {
      const { success } = await LocalAuthentication.authenticateAsync({
        promptMessage: t('unlockMedusa'),
        cancelLabel: t('usePin'),
        disableDeviceFallback: true,
        biometricsSecurityLevel: 'strong'
      })
      return success
    } catch {
      return false
    }
  }

  return { available, authenticate }
}

export default useBiometrics
