import { BottomSheetTextInput } from '@gorhom/bottom-sheet'
import { useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'

import type { IconName } from '@/config/icons'
import useT from '@/hooks/useT'
import { Colors, radius, space, touchSize, Typography } from '@/styles'

import MIcon from './MIcon'
import MIconButton from './MIconButton'
import MText from './MText'

type MTextInputProps = Omit<
  React.ComponentPropsWithRef<typeof TextInput>,
  'style'
> & {
  label?: string
  /** Under the input, e.g. what is wrong with it */
  hint?: string
  invalid?: boolean
  icon?: IconName
  /** Lets the parent bottom sheet move above the keyboard */
  inBottomSheet?: boolean
  /** Shows a button that empties it */
  clear?: { label: string; onPress: () => void }
}

export default function MTextInput({
  label,
  hint,
  invalid = false,
  icon,
  inBottomSheet = false,
  clear,
  secureTextEntry = false,
  multiline = false,
  onFocus,
  onBlur,
  ...props
}: MTextInputProps) {
  const t = useT()
  const [isHidden, setIsHidden] = useState(secureTextEntry)
  const [isFocused, setIsFocused] = useState(false)

  const Input = (
    inBottomSheet ? BottomSheetTextInput : TextInput
  ) as typeof TextInput

  return (
    <View style={styles.field}>
      {label && (
        <MText size="caption" color="muted" weight="medium" style={styles.text}>
          {label}
        </MText>
      )}
      <View
        style={[
          styles.box,
          multiline && styles.multilineBox,
          isFocused && styles.focused,
          invalid && styles.invalid
        ]}
      >
        {icon && <MIcon name={icon} size={18} color={Colors.muted} />}
        <Input
          accessibilityLabel={label}
          placeholderTextColor={Colors.muted}
          selectionColor={Colors.bitcoin}
          cursorColor={Colors.bitcoin}
          maxFontSizeMultiplier={1.4}
          secureTextEntry={isHidden}
          multiline={multiline}
          style={[styles.input, multiline && styles.multiline]}
          onFocus={(event) => {
            setIsFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setIsFocused(false)
            onBlur?.(event)
          }}
          {...props}
        />
        {secureTextEntry && (
          <MIconButton
            icon={isHidden ? 'eye' : 'eyeOff'}
            label={isHidden ? t('showPassword') : t('hidePassword')}
            size={20}
            color={Colors.muted}
            onPress={() => setIsHidden(!isHidden)}
            style={styles.eye}
          />
        )}
        {clear && !!props.value && (
          <MIconButton
            icon="close"
            label={clear.label}
            size={18}
            color={Colors.muted}
            onPress={clear.onPress}
            style={styles.eye}
          />
        )}
      </View>
      {!!hint && (
        <MText
          size="caption"
          color={invalid ? 'danger' : 'muted'}
          style={styles.text}
          accessibilityLiveRegion="polite"
        >
          {hint}
        </MText>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: 6
  },
  text: {
    paddingHorizontal: space.xxs
  },
  box: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.sm + space.xxs,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.raised
  },
  multilineBox: {
    alignItems: 'flex-start'
  },
  focused: {
    borderColor: Colors.bitcoin
  },
  invalid: {
    borderColor: Colors.danger
  },
  input: {
    flex: 1,
    minHeight: touchSize,
    paddingVertical: 0,
    fontFamily: Typography.regular,
    fontSize: Typography.textSizes.body.fontSize,
    color: Colors.white
  },
  multiline: {
    minHeight: 96,
    paddingVertical: space.sm,
    textAlignVertical: 'top'
  },
  eye: {
    marginRight: -space.xs
  }
})
