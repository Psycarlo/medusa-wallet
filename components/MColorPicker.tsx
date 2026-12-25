import { LinearGradient } from 'expo-linear-gradient'
import { StyleSheet, View } from 'react-native'

import { WALLET_COLORS, type WalletColorId } from '@/config/colors'
import useT from '@/hooks/useT'
import { Colors, radius, space, touchSize } from '@/styles'
import haptics from '@/utils/haptics'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

type MColorPickerProps = {
  value: WalletColorId
  onChange: (id: WalletColorId) => void
}

export default function MColorPicker({ value, onChange }: MColorPickerProps) {
  const t = useT()

  return (
    <View style={styles.field}>
      <MText size="caption" color="muted" weight="medium" style={styles.label}>
        {t('color')}
      </MText>
      <View accessibilityRole="radiogroup" style={styles.colors}>
        {WALLET_COLORS.map(({ id, l, r }) => (
          <MPressable
            key={id}
            accessibilityRole="radio"
            accessibilityLabel={t(`colors.${id}`)}
            accessibilityState={{ checked: id === value }}
            pressedScale={0.9}
            onPress={() => {
              haptics.select()
              onChange(id)
            }}
          >
            <LinearGradient
              colors={[l, r]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.color, id === value && styles.selected]}
            >
              {id === value && <MIcon name="check" size={18} />}
            </LinearGradient>
          </MPressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  field: {
    gap: space.xs
  },
  label: {
    paddingHorizontal: space.xxs
  },
  colors: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  color: {
    width: touchSize,
    height: touchSize,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center'
  },
  selected: {
    borderWidth: 2,
    borderColor: Colors.white
  }
})
