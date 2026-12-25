import { StyleSheet, View } from 'react-native'

import { type Space, space } from '@/styles'

type MStackProps = {
  gap?: Space
  center?: boolean
} & React.ComponentPropsWithRef<typeof View>

/** Things on top of each other */
export default function MStack({
  gap = 'xs',
  center = false,
  style,
  ...props
}: MStackProps) {
  return (
    <View
      style={[{ gap: space[gap] }, center && styles.center, style]}
      {...props}
    />
  )
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center'
  }
})
