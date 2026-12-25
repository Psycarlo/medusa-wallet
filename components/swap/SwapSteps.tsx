import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import MCard from '@/components/MCard'
import MDrawnIcon from '@/components/MDrawnIcon'
import MIcon from '@/components/MIcon'
import MSpinner from '@/components/MSpinner'
import MText from '@/components/MText'
import useT from '@/hooks/useT'
import type { Swap } from '@/machines/swap'
import { Colors, Motion, radius, space } from '@/styles'
import { getSwapSteps } from '@/utils/swap'

type SwapStepsProps = {
  swap: Swap
  /** About the step that is happening, e.g. its confirmations */
  detail?: string
}

/** 0 until it is done, then 1. What was done before does not move */
function useDone(isDone: boolean) {
  const progress = useSharedValue(isDone ? 1 : 0)
  useEffect(() => {
    progress.set(withTiming(isDone ? 1 : 0, Motion.enter))
  }, [progress, isDone])
  return progress
}

function Check({ isDone }: { isDone: boolean }) {
  const progress = useDone(isDone)
  const checkStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.5, 1]) }]
  }))
  // Once there is something to write it on
  const drawn = useDerivedValue(() =>
    interpolate(progress.get(), [0.6, 1], [0, 1], 'clamp')
  )

  return (
    <Animated.View style={[styles.check, checkStyle]}>
      <MDrawnIcon
        name="check"
        size={14}
        color={Colors.onBitcoin}
        progress={drawn}
      />
    </Animated.View>
  )
}

/** From a step to the next one. Fills up on the way */
function Line({ isDone }: { isDone: boolean }) {
  const progress = useDone(isDone)
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: progress.get() }]
  }))

  return (
    <View style={styles.line}>
      <Animated.View style={[styles.fill, fillStyle]} />
    </View>
  )
}

/** Where the swap is, in words that do not need to know how it works */
export default function SwapSteps({ swap, detail }: SwapStepsProps) {
  const t = useT()
  const { steps, current } = getSwapSteps(swap)

  return (
    <MCard>
      {steps.map((step, index) => {
        const isDone = index < current
        const isNow = index === current
        const isLast = index === steps.length - 1

        return (
          <View
            key={step}
            accessible
            accessibilityState={{ checked: isDone, busy: isNow }}
            style={styles.step}
          >
            <View style={styles.rail}>
              <View style={[styles.mark, isNow && styles.now]}>
                <Check isDone={isDone} />
                {isNow && !swap.problem && <MSpinner color={Colors.bitcoin} />}
                {isNow && swap.problem && (
                  <MIcon name="triangleAlert" size={14} color={Colors.danger} />
                )}
              </View>
              {!isLast && <Line isDone={isDone} />}
            </View>
            <View style={[styles.texts, !isLast && styles.space]}>
              <MText
                weight={isNow ? 'semibold' : 'medium'}
                color={isNow || isDone ? 'white' : 'muted'}
              >
                {t(step)}
              </MText>
              {isNow && !!detail && (
                <MText size="caption" color="muted" tabular>
                  {detail}
                </MText>
              )}
            </View>
          </View>
        )
      })}
    </MCard>
  )
}

const MARK_SIZE = 28

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    gap: space.sm
  },
  rail: {
    alignItems: 'center'
  },
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  // Over the border
  check: {
    position: 'absolute',
    inset: -1,
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoin,
    alignItems: 'center',
    justifyContent: 'center'
  },
  now: {
    borderColor: Colors.transparent,
    backgroundColor: Colors.bitcoinSoft
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.pressed
  },
  fill: {
    flex: 1,
    backgroundColor: Colors.bitcoin,
    transformOrigin: 'top'
  },
  texts: {
    flex: 1,
    minHeight: MARK_SIZE,
    justifyContent: 'center'
  },
  space: {
    justifyContent: 'flex-start',
    paddingTop: space.xxs,
    paddingBottom: space.lg
  }
})
