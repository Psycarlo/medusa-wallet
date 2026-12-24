import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'

import MButton from './MButton'
import MIcon from './MIcon'
import MIconButton from './MIconButton'
import MText from './MText'

type MNoticeProps = {
  icon: IconName
  title?: string
  text: string
  /** `danger` is for what can cost money */
  tone?: 'info' | 'danger'
  action?: { text: string; onPress: () => void; loading?: boolean }
  dismiss?: { label: string; onPress: () => void }
}

/** Something to know, in its place and not over the screen like a toast */
export default function MNotice({
  icon,
  title,
  text,
  tone = 'info',
  action,
  dismiss
}: MNoticeProps) {
  const color = tone === 'danger' ? Colors.danger : Colors.bitcoin

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, tone === 'danger' && styles.danger]}
    >
      <MIcon name={icon} color={color} />
      <View style={styles.content}>
        {!!title && <MText weight="semibold">{title}</MText>}
        <MText color={title ? 'muted' : 'white'}>{text}</MText>
        {action && (
          <MButton
            text={action.text}
            size="small"
            variant="secondary"
            loading={action.loading}
            onPress={action.onPress}
            style={styles.action}
          />
        )}
      </View>
      {dismiss && (
        <MIconButton
          icon="close"
          label={dismiss.label}
          size={18}
          color={Colors.muted}
          onPress={dismiss.onPress}
          style={styles.dismiss}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: Colors.bitcoinSoft,
    backgroundColor: Colors.surface
  },
  danger: {
    borderColor: Colors.dangerSoft
  },
  content: {
    flex: 1,
    gap: space.xxs
  },
  action: {
    alignSelf: 'flex-start',
    marginTop: space.xs
  },
  dismiss: {
    margin: -space.sm
  }
})
