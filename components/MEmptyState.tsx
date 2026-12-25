import { StyleSheet, View } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'

import MButton from './MButton'
import MIcon from './MIcon'
import MText from './MText'

type MEmptyStateProps = {
  icon: IconName
  title: string
  description?: string
  action?: { text: string; onPress: () => void; loading?: boolean }
}

/** What to say, and do, when there is nothing to show */
export default function MEmptyState({
  icon,
  title,
  description,
  action
}: MEmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <MIcon name={icon} size={28} color={Colors.bitcoin} />
      </View>
      <View style={styles.texts}>
        <MText size="title" weight="semibold" center>
          {title}
        </MText>
        {!!description && (
          <MText color="muted" center>
            {description}
          </MText>
        )}
      </View>
      {action && (
        <MButton
          text={action.text}
          size="small"
          variant="secondary"
          loading={action.loading}
          onPress={action.onPress}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.xl,
    paddingHorizontal: space.md
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoinSoft,
    alignItems: 'center',
    justifyContent: 'center'
  },
  texts: {
    gap: space.xxs,
    maxWidth: 320
  }
})
