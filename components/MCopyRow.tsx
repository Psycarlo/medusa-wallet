import { StyleSheet, View } from 'react-native'

import useCopy from '@/hooks/useCopy'
import useT from '@/hooks/useT'
import { Colors, space } from '@/styles'
import { shorten } from '@/utils/format'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

type MCopyRowProps = {
  label: string
  value: string
  /** What is shown, when it is not what is copied */
  display?: string
  /** Shows all of it, for what has to be compared or recognized */
  full?: boolean
}

/** Address, invoice, hash... Pressing it copies all of it */
export default function MCopyRow({
  label,
  value,
  display,
  full = false
}: MCopyRowProps) {
  const t = useT()
  const copy = useCopy()
  const text = display ?? (full ? value : shorten(value, 12))

  return (
    <MPressable
      accessibilityLabel={`${label}: ${text}`}
      accessibilityHint={t('copy')}
      pressedScale={0.985}
      onPress={() => copy(value)}
      style={styles.row}
    >
      <View style={styles.texts}>
        <MText size="caption" color="muted">
          {label}
        </MText>
        <MText weight="medium" numberOfLines={full ? undefined : 1}>
          {text}
        </MText>
      </View>
      <MIcon name="copy" size={18} color={Colors.muted} />
    </MPressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm
  },
  texts: {
    flex: 1
  }
})
