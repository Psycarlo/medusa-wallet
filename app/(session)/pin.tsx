import { useLocalSearchParams, useRouter } from 'expo-router'
import { useReducer } from 'react'

import MPinPad from '@/components/MPinPad'
import usePinEntry from '@/hooks/usePinEntry'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import type { TranslationKey } from '@/locales'
import { isPinEnabled } from '@/machines/appLock'
import {
  createPinSetup,
  type PinPurpose,
  pinSetupReducer,
  type PinSetupState
} from '@/machines/pinSetup'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'
import { verifyPin } from '@/utils/pin'
import toast from '@/utils/toast'

const TITLES: Record<PinSetupState['step'], TranslationKey> = {
  verify: 'enterYourPin',
  create: 'enterNewPin',
  confirm: 'enterPinAgain',
  done: 'enterPinAgain'
}

/** Nothing moves at the end: the screen goes away */
const STEPS: Record<PinSetupState['step'], number> = {
  verify: 0,
  create: 1,
  confirm: 2,
  done: 2
}

const DONE_MESSAGES: Record<PinPurpose, TranslationKey> = {
  create: 'pinCreated',
  change: 'pinChanged',
  disable: 'pinRemoved',
  biometric: 'biometricEnabled'
}

/** Links can open this screen: a PIN is never replaced without asking for it */
function getPurpose(requested: PinPurpose | undefined, hasPin: boolean) {
  if (!hasPin) return 'create'
  return requested === 'disable' || requested === 'biometric'
    ? requested
    : 'change'
}

export default function Pin() {
  const t = useT()
  const router = useRouter()
  const params = useLocalSearchParams<{ purpose?: PinPurpose }>()
  const updateAppLock = useSettingsStore((state) => state.updateAppLock)
  const { setPin, removePin, pinRetries } = useAuthStore()

  const [state, dispatch] = useReducer(pinSetupReducer, undefined, () =>
    createPinSetup(
      getPurpose(
        params.purpose,
        isPinEnabled(useSettingsStore.getState().appLock)
      )
    )
  )

  function finish(purpose: PinPurpose, pin: string) {
    if (purpose === 'create' || purpose === 'change') setPin(pin)
    if (purpose === 'create') updateAppLock('PIN_SET')
    if (purpose === 'biometric') updateAppLock('BIOMETRIC_ENABLED')
    if (purpose === 'disable') {
      updateAppLock('PIN_REMOVED')
      removePin()
    }

    toast.success(t(DONE_MESSAGES[purpose]))
    router.back()
  }

  const entry = usePinEntry((pin) => {
    if (state.step === 'verify' && !verifyPin(pin)) return 'rejected'
    if (state.step === 'confirm' && pin !== state.newPin) {
      dispatch({ type: 'MISMATCH' })
      return 'rejected'
    }

    const event = { type: 'PIN_ENTERED', pin } as const
    const next = pinSetupReducer(state, event)
    dispatch(event)
    if (next.step !== 'done') return 'next'

    finish(next.purpose, pin)
    return 'accepted'
  })

  function getMessage() {
    if (state.step === 'create' && state.mismatch) return t('pinsDoNotMatch')
    if (state.step === 'verify' && entry.rejections > 0)
      return t('pinAttempts', { count: pinRetries })
    return undefined
  }

  return (
    <MScreen scroll={false}>
      <MPinPad
        title={t(TITLES[state.step])}
        step={STEPS[state.step]}
        message={getMessage()}
        entry={entry}
      />
    </MScreen>
  )
}
