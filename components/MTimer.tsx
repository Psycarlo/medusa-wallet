import { useEffect, useEffectEvent, useState } from 'react'

import { formatTimer } from '@/utils/format'

import MText from './MText'

type MTimerProps = {
  /** Unix time in milliseconds the countdown ends at */
  expiresAt: number
  onExpire?: () => void
}

function getSecondsLeft(expiresAt: number) {
  return Math.max(Math.ceil((expiresAt - Date.now()) / 1000), 0)
}

/**
 * Counts down to `expiresAt`. Based on the clock instead of on ticks, so it
 * stays right after the app was in the background.
 */
export default function MTimer({ expiresAt, onExpire }: MTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    getSecondsLeft(expiresAt)
  )
  const handleExpire = useEffectEvent(() => onExpire?.())

  useEffect(() => {
    function tick() {
      const left = getSecondsLeft(expiresAt)
      setSecondsLeft(left)
      if (left > 0) return
      clearInterval(timer)
      handleExpire()
    }

    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [expiresAt])

  return (
    <MText
      size="caption"
      weight="medium"
      tabular
      color={secondsLeft < 60 ? 'danger' : 'muted'}
    >
      {formatTimer(secondsLeft)}
    </MText>
  )
}
