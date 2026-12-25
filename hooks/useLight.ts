import { useEffect, useEffectEvent, useRef } from 'react'
import { useWindowDimensions, type ViewInstance } from 'react-native'
import {
  useAnimatedReaction,
  useFrameCallback,
  useReducedMotion,
  useSharedValue
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { playLight } from '@/store/light'
import { LIGHT_END, type Way } from '@/utils/light'

/** Longer frames only count as this: a slow start does not skip anything */
const LONGEST_FRAME = 50

/**
 * Light that arrives at a view or leaves from it, once, when it appears.
 * `time` is for what the view does meanwhile. Without a way, and with Reduce
 * Motion, it is over from the start.
 */
function useLight(way: Way | undefined) {
  const reducedMotion = useReducedMotion()
  const { width, height } = useWindowDimensions()
  const plays = !!way && !reducedMotion
  const time = useSharedValue(plays ? 0 : LIGHT_END)
  const ref = useRef<ViewInstance>(null)
  const stop = useRef<() => void>(undefined)

  const clock = useFrameCallback(({ timeSincePreviousFrame }) => {
    if (time.get() >= LIGHT_END) return
    const passed = Math.min(timeSincePreviousFrame ?? 0, LONGEST_FRAME)
    time.set(Math.min(time.get() + passed, LIGHT_END))
  }, false)

  function finish() {
    clock.setActive(false)
    stop.current?.()
  }
  useAnimatedReaction(
    () => time.get() >= LIGHT_END,
    (isOver, wasOver) => {
      if (isOver && wasOver === false) scheduleOnRN(finish)
    }
  )

  const play = useEffectEvent(() => {
    if (!way || !plays) return
    ref.current?.measureInWindow((x, y, viewWidth, viewHeight) => {
      const center = { x: x + viewWidth / 2, y: y + viewHeight / 2 }
      stop.current = playLight({ way, width, height, center, time })
    })
    clock.setActive(true)
  })
  useEffect(() => {
    play()
    return () => stop.current?.()
  }, [])

  return { ref, time, plays }
}

export default useLight
