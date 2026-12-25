import { Children } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

import { Colors, radius, space } from '@/styles'

import MText from './MText'

type MCardProps = {
  title?: string
  /** One row for each child, with a line between them */
  list?: boolean
  style?: StyleProp<ViewStyle>
  children: React.ReactNode
}

export default function MCard({
  title,
  list = false,
  style,
  children
}: MCardProps) {
  const rows = Children.toArray(children)

  return (
    <View style={styles.section}>
      {title && (
        <MText
          accessibilityRole="header"
          color="muted"
          size="caption"
          weight="medium"
          style={styles.title}
        >
          {title}
        </MText>
      )}
      <View style={[styles.card, !list && styles.padding, style]}>
        {list
          ? rows.map((row, index) => (
              // oxlint-disable-next-line react/no-array-index-key -- rows never move
              <View key={index} style={index > 0 && styles.line}>
                {row}
              </View>
            ))
          : children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  section: {
    gap: space.xs
  },
  title: {
    paddingHorizontal: space.xxs
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden'
  },
  padding: {
    padding: space.md
  },
  line: {
    borderTopWidth: 1,
    borderTopColor: Colors.border
  }
})
