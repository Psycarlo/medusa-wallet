import { useEffect, useState } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { Motion, space } from '@/styles'

/** Where a step is, for `progress` */
const BEFORE = 0
const HERE = 1
const GONE = 2

/** The last step is almost gone by then, so both are not read at once. The one
 * that ends a task does not wait: what is in it takes its time */
const DELAY = 70

type StepProps = {
  still: boolean
  leaves: boolean
  /** To its left (-1) or right (1), or in the same place (0) */
  side: number
  style: StyleProp<ViewStyle>
  onGone: () => void
  children: React.ReactNode
}

function Step({ still, leaves, side, style, onGone, children }: StepProps) {
  const progress = useSharedValue(still ? HERE : BEFORE)

  useEffect(() => {
    if (leaves)
      progress.set(
        withTiming(GONE, Motion.exit, (finished) => {
          if (finished) scheduleOnRN(onGone)
        })
      )
    else
      progress.set(
        withDelay(side === 0 ? 0 : DELAY, withTiming(HERE, Motion.enter))
      )
  }, [progress, leaves, side, onGone])

  const stepStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [BEFORE, HERE, GONE], [0, 1, 0]),
    transform: [
      {
        translateX:
          side *
          interpolate(
            progress.get(),
            [BEFORE, HERE, GONE],
            [space.xl, 0, -space.md]
          )
      }
    ]
  }))

  return (
    <Animated.View
      accessibilityElementsHidden={leaves}
      importantForAccessibility={leaves ? 'no-hide-descendants' : 'auto'}
      pointerEvents={leaves ? 'none' : 'auto'}
      style={[style, leaves && StyleSheet.absoluteFill, stepStyle]}
    >
      {children}
    </Animated.View>
  )
}

type Shown = { index: number; children: React.ReactNode }

type MStepProps = {
  /** Place of the step in its task */
  index: number
  /** It is how the task ended: it takes the place of the last step, and what
   * is in it does the rest */
  ends?: boolean
  /** Takes all the space there is */
  fill?: boolean
  style?: StyleProp<ViewStyle>
  children: React.ReactNode
}

/**
 * One step of a task. The next one comes from the right, like the screens do,
 * and the one before from the left, while the step that was there goes away.
 */
export default function MStep({
  index,
  ends = false,
  fill = false,
  style,
  children
}: MStepProps) {
  // The children are kept to show the last ones while they go away
  const [{ now, last, side }, setSteps] = useState<{
    now: Shown
    last?: Shown
    side?: number
  }>({ now: { index, children } })
  if (index !== now.index)
    setSteps({
      now: { index, children },
      last: now,
      side: ends ? 0 : Math.sign(index - now.index)
    })
  else if (children !== now.children)
    setSteps((steps) => ({ ...steps, now: { index, children } }))

  const [forget] = useState(
    () => () => setSteps((steps) => ({ ...steps, last: undefined }))
  )

  const steps = last ? [last, now] : [now]
  return (
    <View style={fill && styles.fill}>
      {steps.map((step) => (
        <Step
          key={step.index}
          still={side === undefined}
          leaves={step !== now}
          side={side ?? 0}
          style={[fill && styles.fill, style]}
          onGone={forget}
        >
          {step.children}
        </Step>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  fill: {
    flex: 1
  }
})
