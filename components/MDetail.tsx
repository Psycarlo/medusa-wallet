import { StyleSheet, View } from 'react-native'

import { space } from '@/styles'

import MText from './MText'

type MDetailProps = {
  label: string
  /** Text, or something with its own format */
  children: React.ReactNode
  color?: React.ComponentProps<typeof MText>['color']
  lines?: number
}

/** A name and its value, in one row */
export default function MDetail({
  label,
  children,
  color = 'white',
  lines = 2
}: MDetailProps) {
  return (
    <View accessible style={styles.row}>
      <MText color="muted">{label}</MText>
      {typeof children === 'string' ? (
        <MText
          color={color}
          weight="medium"
          numberOfLines={lines}
          tabular
          style={styles.value}
        >
          {children}
        </MText>
      ) : (
        <View style={styles.content}>{children}</View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm
  },
  value: {
    flexShrink: 1,
    textAlign: 'right'
  },
  content: {
    flexShrink: 1,
    alignItems: 'flex-end'
  }
})
