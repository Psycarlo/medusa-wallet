import { Blur, Canvas, Group, Path, Skia } from '@shopify/react-native-skia'
import * as SplashScreen from 'expo-splash-screen'
import { useState } from 'react'
import { Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { WORDMARK } from '@/config/splash'
import { Colors } from '@/styles'
import { getStage } from '@/utils/splash/grains'
import { getExit, getLeaveTime, getWord } from '@/utils/splash/timeline'

import SplashGrains from './SplashGrains'

/** Longer frames only count as this: a slow start does not skip the splash */
const LONGEST_FRAME = 50
const GLOW_BLUR = 10
/** Everything in its place, for Reduce Motion */
const STILL_TIME = 60_000

const wordmark = Skia.Path.MakeFromSVGString(WORDMARK.path)

/** Milliseconds since the first frame, and since it started to leave */
function useSplashClock(reducedMotion: boolean, onGone: () => void) {
  const time = useSharedValue(0)
  const leftAt = useSharedValue<number | null>(null)
  const lastFrame = useSharedValue(-1)
  const isGone = useSharedValue(false)

  useFrameCallback(({ timestamp }) => {
    if (isGone.get()) return
    const last = lastFrame.get()
    const now =
      time.get() + (last < 0 ? 0 : Math.min(timestamp - last, LONGEST_FRAME))
    lastFrame.set(timestamp)
    time.set(now)

    if (leftAt.get() === null && now >= getLeaveTime(reducedMotion))
      leftAt.set(now)
    if (!getExit(now, leftAt.get()).isGone) return
    isGone.set(true)
    scheduleOnRN(onGone)
  })

  return { time, leftAt }
}

type MSplashProps = {
  /** Nothing of it can be seen any more */
  onGone: () => void
}

/**
 * Plankton gathers into a jellyfish that swims up and writes "Medusa" with
 * its light. The app starts below it, so it makes nothing wait. Only when the
 * app is opened from zero, and a touch skips it.
 */
export default function MSplash({ onGone }: MSplashProps) {
  const reducedMotion = useReducedMotion()
  const { width, height } = useWindowDimensions()
  // The size can change while the system bars settle, and it would start again
  const [stage] = useState(() => getStage(width, height))
  const { time, leftAt } = useSplashClock(reducedMotion, onGone)

  const grainTime = useDerivedValue(() =>
    reducedMotion ? STILL_TIME : time.get()
  )
  const content = useDerivedValue(
    () => getExit(time.get(), leftAt.get()).content
  )
  const still = useDerivedValue(() =>
    reducedMotion ? getWord(time.get(), true).word : 1
  )
  const word = useDerivedValue(() => getWord(time.get(), reducedMotion).word)
  const glow = useDerivedValue(() => getWord(time.get(), reducedMotion).glow)
  const coverStyle = useAnimatedStyle(() => ({
    opacity: getExit(time.get(), leftAt.get()).cover
  }))

  function skip() {
    if (leftAt.get() === null) leftAt.set(time.get())
  }

  const { x, y, scale } = stage.word

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // The native splash has the same color, so nobody sees the change
      onLayout={() => SplashScreen.hide()}
      style={[styles.cover, coverStyle]}
    >
      <Pressable onPress={skip} style={StyleSheet.absoluteFill}>
        <Canvas style={styles.canvas}>
          <Group opacity={content}>
            <Group opacity={still}>
              <SplashGrains time={grainTime} stage={stage} />
            </Group>
            {wordmark && (
              <Group
                transform={[{ translateX: x }, { translateY: y }, { scale }]}
              >
                <Path path={wordmark} color={Colors.bitcoin} opacity={glow}>
                  <Blur blur={GLOW_BLUR / scale} />
                </Path>
                <Path path={wordmark} color={Colors.white} opacity={word} />
              </Group>
            )}
          </Group>
        </Canvas>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.dark
  },
  canvas: {
    flex: 1
  }
})
