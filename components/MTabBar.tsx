import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import { useEffect } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, {
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import useSwapNews from '@/hooks/useSwapNews'
import useT from '@/hooks/useT'
import type { TranslationKey } from '@/locales'
import { Colors, Motion, radius, screenPadding, space } from '@/styles'
import haptics from '@/utils/haptics'
import {
  getTabLayout,
  TAB_BAR_GAP,
  TAB_BAR_HEIGHT,
  TAB_BAR_PADDING
} from '@/utils/tabBar'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

const TABS: Record<string, { icon: IconName; label: TranslationKey }> = {
  index: { icon: 'zap', label: 'wallet' },
  bridge: { icon: 'bridge', label: 'bridge' },
  settings: { icon: 'settings', label: 'settings' }
}

type TabProps = {
  icon: IconName
  label: string
  focused: boolean
  /** Why it has a dot, if it has one */
  news?: string
  width: number
  onPress: () => void
}

function Tab({ icon, label, focused, news, width, onPress }: TabProps) {
  const focus = useSharedValue(focused ? 1 : 0)
  const animatedWidth = useSharedValue(width)

  useEffect(() => {
    focus.set(withTiming(focused ? 1 : 0, Motion.fade))
  }, [focus, focused])

  useEffect(() => {
    animatedWidth.set(withSpring(width, Motion.softSpring))
  }, [animatedWidth, width])

  const tabStyle = useAnimatedStyle(() => ({ width: animatedWidth.get() }))
  const mutedStyle = useAnimatedStyle(() => ({ opacity: 1 - focus.get() }))
  const activeStyle = useAnimatedStyle(() => ({ opacity: focus.get() }))

  return (
    <Animated.View style={tabStyle}>
      <MPressable
        accessibilityRole="tab"
        accessibilityLabel={news ? `${label}, ${news}` : label}
        accessibilityState={{ selected: focused }}
        pressedScale={0.94}
        onPress={onPress}
        style={styles.tab}
      >
        <Animated.View style={[styles.mutedIcon, mutedStyle]}>
          <MIcon name={icon} size={22} color={Colors.muted} />
          {!!news && <View style={styles.dot} />}
        </Animated.View>
        <Animated.View style={[styles.active, activeStyle]}>
          <MIcon name={icon} size={22} color={Colors.onBitcoin} />
          <MText
            color="onBitcoin"
            weight="semibold"
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}
            style={styles.label}
          >
            {label}
          </MText>
        </Animated.View>
      </MPressable>
    </Animated.View>
  )
}

type BlobProps = { left: number; right: number }

/**
 * Orange shape behind the active tab. Each side has its own spring, so it
 * stretches on the way like a jellyfish and gathers when it arrives.
 */
function Blob({ left, right }: BlobProps) {
  const reducedMotion = useReducedMotion()
  const x = useSharedValue(left)
  const end = useSharedValue(right)
  const opacity = useSharedValue(1)

  useEffect(() => {
    if (left === x.get() && right === end.get()) return
    const goesRight = left > x.get()
    const { quickSpring, softSpring } = Motion
    x.set(withSpring(left, goesRight ? softSpring : quickSpring))
    end.set(withSpring(right, goesRight ? quickSpring : softSpring))

    if (!reducedMotion) return
    opacity.set(0)
    opacity.set(
      withTiming(1, { ...Motion.fade, reduceMotion: ReduceMotion.Never })
    )
  }, [left, right, x, end, opacity, reducedMotion])

  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    width: Math.max(end.get() - x.get(), 0),
    transform: [{ translateX: x.get() }]
  }))

  return <Animated.View style={[styles.blob, style]} />
}

/** Goes down with the keyboard, which needs its place */
function useKeyboardHiding(distance: number) {
  const { progress } = useReanimatedKeyboardAnimation()

  return useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [1, 0], 'clamp'),
    transform: [{ translateY: progress.get() * distance }]
  }))
}

/** Floats over the content: a pill with the tabs, and the scanner apart */
export default function MTabBar({
  state,
  emitter,
  navigateToTab,
  insets
}: BottomTabBarProps) {
  const t = useT()
  const router = useRouter()
  const window = useWindowDimensions()
  const { active, waiting } = useSwapNews()
  const hasNews = !!active || waiting > 0

  const height = TAB_BAR_HEIGHT + TAB_BAR_GAP + insets.bottom
  const keyboardStyle = useKeyboardHiding(height)

  const routes = state.routes.filter(({ name }) => name in TABS)
  const focusedKey = state.routes[state.index].key
  const focusedIndex = routes.findIndex(({ key }) => key === focusedKey)
  // Known without measuring, so the tabs are there from the first frame
  const pillWidth = window.width - screenPadding * 2 - space.sm - TAB_BAR_HEIGHT
  const layout = getTabLayout(pillWidth, routes.length, focusedIndex)

  function handlePress(routeKey: string) {
    const { defaultPrevented } = emitter.emit({
      type: 'tabPress',
      target: routeKey,
      canPreventDefault: true
    })
    if (routeKey === focusedKey || defaultPrevented) return
    haptics.select()
    navigateToTab(routeKey)
  }

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.container, keyboardStyle]}
    >
      <LinearGradient
        colors={[Colors.darkClear, Colors.dark]}
        locations={[0, 0.7]}
        pointerEvents="none"
        style={[styles.shade, { height: height + space.xl }]}
      />
      <View
        pointerEvents="box-none"
        style={[styles.bar, { paddingBottom: insets.bottom + TAB_BAR_GAP }]}
      >
        <View accessibilityRole="tablist" style={styles.pill}>
          <Blob left={layout.blobLeft} right={layout.blobRight} />
          {routes.map(({ key, name }, index) => (
            <Tab
              key={key}
              icon={TABS[name].icon}
              label={t(TABS[name].label)}
              focused={index === focusedIndex}
              news={
                hasNews && name === 'bridge' ? t('swap.running') : undefined
              }
              width={layout.widths[index]}
              onPress={() => handlePress(key)}
            />
          ))}
        </View>
        <MPressable
          accessibilityLabel={t('scanQRCode')}
          pressedScale={0.92}
          onPress={() => {
            haptics.tap()
            router.navigate('/scan')
          }}
          style={styles.scan}
        >
          <MIcon name="scan" size={26} color={Colors.onBitcoin} />
        </MPressable>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0
  },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0
  },
  bar: {
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: screenPadding
  },
  pill: {
    flex: 1,
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    padding: TAB_BAR_PADDING,
    borderRadius: radius.full,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border
  },
  blob: {
    position: 'absolute',
    left: 0,
    top: TAB_BAR_PADDING,
    bottom: TAB_BAR_PADDING,
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoin
  },
  tab: {
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    overflow: 'hidden'
  },
  mutedIcon: {
    position: 'absolute'
  },
  dot: {
    position: 'absolute',
    top: -space.xxs,
    right: -space.xs,
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoin
  },
  active: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs
  },
  label: {
    flexShrink: 1
  },
  scan: {
    width: TAB_BAR_HEIGHT,
    height: TAB_BAR_HEIGHT,
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoin,
    alignItems: 'center',
    justifyContent: 'center'
  }
})
