import { StyleSheet } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

/** They are lower than what a finger needs */
const SLOP = { top: 4, bottom: 4 }

type MChipProps = {
  text: string
  /** What pressing it does, after the text */
  icon?: IconName
  /** Orange: it is in use, or it is an action by itself */
  highlighted?: boolean
  accessibilityHint?: string
  onPress: () => void
}

/** Small option next to what it changes */
export default function MChip({
  text,
  icon,
  highlighted = false,
  accessibilityHint,
  onPress
}: MChipProps) {
  return (
    <MPressable
      accessibilityLabel={text}
      accessibilityHint={accessibilityHint}
      hitSlop={SLOP}
      onPress={() => {
        haptics.select()
        onPress()
      }}
      style={[styles.chip, highlighted && styles.highlighted]}
    >
      <MText
        weight="medium"
        color={highlighted ? 'bitcoin' : 'white'}
        tabular
        numberOfLines={1}
        style={styles.text}
      >
        {text}
      </MText>
      {icon && (
        <MIcon
          name={icon}
          size={14}
          color={highlighted ? Colors.bitcoin : Colors.muted}
        />
      )}
    </MPressable>
  )
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    maxWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.sm,
    borderRadius: radius.full,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border
  },
  highlighted: {
    backgroundColor: Colors.bitcoinSoft
  },
  text: {
    flexShrink: 1
  }
})
