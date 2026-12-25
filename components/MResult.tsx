import { useEffect, useEffectEvent } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming
} from 'react-native-reanimated'

import useLight from '@/hooks/useLight'
import useShake from '@/hooks/useShake'
import { Colors, Motion, radius, space } from '@/styles'
import haptics from '@/utils/haptics'
import { DISC_SIZE, getCheck, getDisc, LANDED, type Way } from '@/utils/light'

import MAppear from './MAppear'
import MDrawnIcon from './MDrawnIcon'
import MIcon from './MIcon'
import MText from './MText'

type Tone = 'success' | 'pending' | 'danger'

const ICON_SIZE = 40

/** Milliseconds until the texts come, and then what is below them. The light
 * needs some room before, but nobody waits for it to know what happened */
const DELAYS = { light: [180, 260], still: [80, 150] }
/** There has to be something to see before it says no */
const SHAKE_DELAY = 180

type SuccessIconProps = {
  /** Where the money went, if it ended now */
  way: Way | undefined
}

/** The light that arrives or leaves ends as a check */
function SuccessIcon({ way }: SuccessIconProps) {
  const { ref, time, plays } = useLight(way)
  const discStyle = useAnimatedStyle(() => {
    const { opacity, scale } = getDisc(time.get())
    return { opacity, transform: [{ scale }] }
  })
  const check = useDerivedValue(() => getCheck(time.get()))

  const feel = useEffectEvent(() => {
    if (!way) return
    if (!plays) return haptics.success()
    const timer = setTimeout(haptics.success, LANDED)
    return () => clearTimeout(timer)
  })
  useEffect(() => feel(), [])

  return (
    // Not the one that moves, so its place can be measured
    <View ref={ref} collapsable={false}>
      <Animated.View style={[styles.icon, styles.success, discStyle]}>
        <MDrawnIcon
          name="check"
          size={ICON_SIZE}
          color={Colors.onBitcoin}
          progress={check}
        />
      </Animated.View>
    </View>
  )
}

/** Leaves the icon like a wave, again and again until something happens */
function Wave() {
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.set(withRepeat(withTiming(1, Motion.wave), -1))
  }, [progress])

  const waveStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.15, 0.7, 1], [0, 1, 0, 0]),
    transform: [{ scale: interpolate(progress.get(), [0, 0.7], [1, 1.5]) }]
  }))

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.wave, waveStyle]} />
  )
}

type OtherIconProps = { tone: 'pending' | 'danger'; fresh: boolean }

function OtherIcon({ tone, fresh }: OtherIconProps) {
  const isPending = tone === 'pending'
  const { shake, shakeStyle } = useShake()
  const appeared = useSharedValue(fresh ? 0 : 1)

  const appear = useEffectEvent(() => {
    if (!fresh) return
    appeared.set(withSpring(1, Motion.softSpring))
    if (isPending) return
    const timer = setTimeout(() => {
      haptics.error()
      shake()
    }, SHAKE_DELAY)
    return () => clearTimeout(timer)
  })
  useEffect(() => appear(), [])

  const iconStyle = useAnimatedStyle(() => ({
    opacity: Math.min(appeared.get() * 2, 1),
    transform: [{ scale: interpolate(appeared.get(), [0, 1], [0.6, 1]) }]
  }))

  return (
    <Animated.View style={shakeStyle}>
      {isPending && fresh && <Wave />}
      <Animated.View style={[styles.icon, styles[tone], iconStyle]}>
        <MIcon
          name={isPending ? 'hourglass' : 'close'}
          size={ICON_SIZE}
          color={isPending ? Colors.bitcoin : Colors.danger}
        />
      </Animated.View>
    </Animated.View>
  )
}

type MResultProps = {
  tone: Tone
  title: string
  description?: string
  /** It ended now, and not some day in the past: this can be seen and felt */
  fresh?: boolean
  /** Where the money went, for what ended well */
  way?: Way
  /** Amounts, details and what to do next */
  children?: React.ReactNode
}

/** How something with money in it ended */
export default function MResult({
  tone,
  title,
  description,
  fresh = false,
  way = 'in',
  children
}: MResultProps) {
  const isSuccess = tone === 'success'
  const [textsDelay, childrenDelay] = isSuccess ? DELAYS.light : DELAYS.still

  return (
    <View style={styles.result}>
      {isSuccess ? (
        <SuccessIcon way={fresh ? way : undefined} />
      ) : (
        <OtherIcon tone={tone} fresh={fresh} />
      )}
      <View style={styles.texts}>
        <MAppear
          still={!fresh}
          from="below"
          delay={textsDelay}
          style={styles.texts}
        >
          <MText
            accessibilityRole="header"
            accessibilityLiveRegion="assertive"
            size="heading"
            weight="bold"
            center
          >
            {title}
          </MText>
          {!!description && (
            <MText color="muted" center>
              {description}
            </MText>
          )}
        </MAppear>
        {children && (
          <MAppear still={!fresh} from="below" delay={childrenDelay}>
            {children}
          </MAppear>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  result: {
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.xl
  },
  icon: {
    width: DISC_SIZE,
    height: DISC_SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center'
  },
  success: {
    backgroundColor: Colors.bitcoin
  },
  pending: {
    backgroundColor: Colors.bitcoinSoft
  },
  danger: {
    backgroundColor: Colors.dangerSoft
  },
  wave: {
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoinSoft
  },
  texts: {
    alignSelf: 'stretch',
    gap: space.xs
  }
})
