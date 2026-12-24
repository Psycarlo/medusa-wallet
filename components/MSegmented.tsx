import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  withSpring
} from 'react-native-reanimated'

import { Colors, Motion, radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MPressable from './MPressable'
import MText from './MText'

const PADDING = space.xxs

type MSegmentedProps<Value extends string> = {
  options: { value: Value; label: string }[]
  value: Value
  onChange: (value: Value) => void
}

/** One choice between a few, all of them visible */
export default function MSegmented<Value extends string>({
  options,
  value,
  onChange
}: MSegmentedProps<Value>) {
  const [width, setWidth] = useState(0)
  const segmentWidth = Math.max(width - PADDING * 2, 0) / options.length
  const index = options.findIndex((option) => option.value === value)

  const x = useDerivedValue(() =>
    withSpring(index * segmentWidth, Motion.softSpring)
  )
  const markStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }]
  }))

  return (
    <View
      accessibilityRole="radiogroup"
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      style={styles.track}
    >
      <Animated.View
        style={[styles.mark, { width: segmentWidth }, markStyle]}
      />
      {options.map((option) => {
        const selected = option.value === value
        return (
          <MPressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label}
            onPress={() => {
              if (selected) return
              haptics.select()
              onChange(option.value)
            }}
            style={styles.segment}
          >
            <MText
              weight={selected ? 'semibold' : 'medium'}
              color={selected ? 'white' : 'muted'}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {option.label}
            </MText>
          </MPressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    height: 48,
    padding: PADDING,
    borderRadius: radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  },
  mark: {
    position: 'absolute',
    top: PADDING,
    bottom: PADDING,
    left: PADDING,
    borderRadius: radius.full,
    backgroundColor: Colors.pressed,
    borderWidth: 1,
    borderColor: Colors.border
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs
  }
})
