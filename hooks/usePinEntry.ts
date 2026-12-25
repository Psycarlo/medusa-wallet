import { useEffect, useEffectEvent, useReducer } from 'react'

import type { NumPadKey } from '@/components/MNumPad'
import { initialPinEntryState, pinEntryReducer } from '@/machines/pinEntry'
import haptics from '@/utils/haptics'

import useShake from './useShake'

/** Lets the last digit be seen before anything else happens */
const CHECK_DELAY = 160

/** `next` accepts the PIN and asks for another one */
type PinAnswer = 'accepted' | 'rejected' | 'next'

/**
 * PIN pad state (see `machines/pinEntry.ts`). `onComplete` runs once all
 * digits are typed and says what to do with them.
 */
function usePinEntry(onComplete: (pin: string) => PinAnswer) {
  const [state, dispatch] = useReducer(pinEntryReducer, initialPinEntryState)
  const { shake, shakeStyle } = useShake()

  const check = useEffectEvent((pin: string) => {
    const answer = onComplete(pin)
    if (answer === 'accepted') return dispatch({ type: 'ACCEPTED' })
    if (answer === 'next') return dispatch({ type: 'RESET' })

    dispatch({ type: 'REJECTED' })
    shake()
    haptics.error()
  })

  useEffect(() => {
    if (state.phase !== 'checking') return
    const timer = setTimeout(() => check(state.digits), CHECK_DELAY)
    return () => clearTimeout(timer)
  }, [state.phase, state.digits])

  function handleKey(key: NumPadKey) {
    if (key === 'DEL') dispatch({ type: 'DELETE' })
    else if (typeof key === 'number') dispatch({ type: 'DIGIT', digit: key })
  }

  return {
    phase: state.phase,
    digitCount: state.digits.length,
    /** Rejected attempts since the last accepted one */
    rejections: state.rejections,
    handleKey,
    shakeStyle
  }
}

export default usePinEntry
