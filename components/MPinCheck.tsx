import { useEffect, useEffectEvent, useRef } from 'react'

import useBiometrics from '@/hooks/useBiometrics'
import usePinEntry from '@/hooks/usePinEntry'
import useT from '@/hooks/useT'
import { isBiometricEnabled } from '@/machines/appLock'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'
import { verifyPin } from '@/utils/pin'

import MPinPad from './MPinPad'

type MPinCheckProps = {
  onAccepted: () => void
  /** Asks for the fingerprint or face once, without waiting for a tap */
  asksBiometric?: boolean
  onForgot?: () => void
}

/** The PIN of the app, or the fingerprint or face that replaces it */
export default function MPinCheck({
  onAccepted,
  asksBiometric = false,
  onForgot
}: MPinCheckProps) {
  const t = useT()
  const biometrics = useBiometrics()
  const pinRetries = useAuthStore((state) => state.pinRetries)
  const biometricEnabled = useSettingsStore((state) =>
    isBiometricEnabled(state.appLock)
  )
  const asked = useRef(false)
  const canUseBiometrics = biometricEnabled && biometrics.available

  const entry = usePinEntry((pin) => {
    if (!verifyPin(pin)) return 'rejected'
    onAccepted()
    return 'accepted'
  })

  async function handleBiometric() {
    if (await biometrics.authenticate()) onAccepted()
  }

  const askOnce = useEffectEvent(() => {
    if (asked.current) return
    asked.current = true
    handleBiometric()
  })

  useEffect(() => {
    if (asksBiometric && canUseBiometrics) askOnce()
  }, [asksBiometric, canUseBiometrics])

  return (
    <MPinPad
      title={t('enterYourPin')}
      message={
        entry.rejections > 0
          ? t('pinAttempts', { count: pinRetries })
          : undefined
      }
      entry={entry}
      onBiometric={canUseBiometrics ? handleBiometric : undefined}
      onForgot={onForgot}
    />
  )
}
