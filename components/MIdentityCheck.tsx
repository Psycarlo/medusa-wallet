import { useEffect, useEffectEvent } from 'react'

import useDeviceAuth from '@/hooks/useDeviceAuth'
import useT from '@/hooks/useT'
import { isPinEnabled } from '@/machines/appLock'
import { useSettingsStore } from '@/store/settings'

import MEmptyState from './MEmptyState'
import MPinCheck from './MPinCheck'

type MIdentityCheckProps = {
  /** What is behind it */
  title: string
  description: string
  onAccepted: () => void
}

/** Without a PIN in the app, what unlocks the phone has to do */
function DeviceCheck({ title, description, onAccepted }: MIdentityCheckProps) {
  const t = useT()
  const authenticate = useDeviceAuth()

  async function handleAsk() {
    const result = await authenticate()
    // A phone that opens for anybody has nothing to ask for
    if (result !== 'rejected') onAccepted()
  }

  const askOnce = useEffectEvent(handleAsk)
  useEffect(() => {
    askOnce()
  }, [])

  return (
    <MEmptyState
      icon="lock"
      title={title}
      description={description}
      action={{ text: t('confirmItsYou'), onPress: handleAsk }}
    />
  )
}

/** Asks who is using the app, for what a stolen unlocked phone can't show */
export default function MIdentityCheck(props: MIdentityCheckProps) {
  const hasPin = useSettingsStore((state) => isPinEnabled(state.appLock))
  return hasPin ? (
    <MPinCheck onAccepted={props.onAccepted} />
  ) : (
    <DeviceCheck {...props} />
  )
}
