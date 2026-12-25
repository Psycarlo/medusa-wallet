import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MSwitch from './MSwitch'
import MText from './MText'

type MListItemProps = {
  title: string
  /** Second line, under the title */
  subtitle?: string
  icon?: IconName
  /** At the end of the row. Pressable rows get an arrow without it */
  trailing?: React.ReactNode
  danger?: boolean
  /** Makes the whole row a switch */
  checked?: boolean
  accessibilityHint?: string
  onPress?: () => void
}

export default function MListItem({
  title,
  subtitle,
  icon,
  trailing,
  danger = false,
  checked,
  accessibilityHint,
  onPress
}: MListItemProps) {
  const isSwitch = checked !== undefined

  const content = (
    <>
      {icon && (
        <View style={[styles.icon, danger && styles.iconDanger]}>
          <MIcon
            name={icon}
            size={18}
            color={danger ? Colors.danger : Colors.bitcoin}
          />
        </View>
      )}
      <View style={styles.texts}>
        <MText weight="medium" color={danger ? 'danger' : 'white'}>
          {title}
        </MText>
        {!!subtitle && (
          <MText size="caption" color="muted" numberOfLines={6}>
            {subtitle}
          </MText>
        )}
      </View>
      {isSwitch && <MSwitch value={checked} />}
      {trailing}
      {!!onPress && !trailing && !isSwitch && !danger && (
        <MIcon name="chevronRight" size={18} color={Colors.muted} />
      )}
    </>
  )

  if (!onPress) return <View style={styles.row}>{content}</View>

  function handlePress() {
    if (isSwitch) haptics.select()
    onPress?.()
  }

  return (
    <MPressable
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityHint={accessibilityHint}
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityState={{ checked }}
      pressedScale={0.985}
      onPress={handlePress}
      style={styles.row}
    >
      {content}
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
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: Colors.bitcoinSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  iconDanger: {
    backgroundColor: Colors.dangerSoft
  },
  texts: {
    flex: 1,
    gap: 1
  }
})
