import { StyleSheet, View } from 'react-native'

import { type Space, space } from '@/styles'

type MRowProps = {
  gap?: Space
  justify?: 'flex-start' | 'center' | 'space-between' | 'flex-end'
  align?: 'center' | 'baseline' | 'flex-start'
} & React.ComponentPropsWithRef<typeof View>

/** Things next to each other */
export default function MRow({
  gap = 'xs',
  justify = 'flex-start',
  align = 'center',
  style,
  ...props
}: MRowProps) {
  return (
    <View
      style={[
        styles.row,
        { gap: space[gap], justifyContent: justify, alignItems: align },
        style
      ]}
      {...props}
    />
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row'
  }
})
