import { StyleSheet, View } from 'react-native'

import { space } from '@/styles'

import MSpinner from './MSpinner'
import MText from './MText'

/** While there is nothing else to show on the screen */
export default function MLoading({ text }: { text?: string }) {
  return (
    <View style={styles.loading}>
      <MSpinner size="large" />
      {!!text && <MText color="muted">{text}</MText>}
    </View>
  )
}

const styles = StyleSheet.create({
  loading: {
    alignItems: 'center',
    gap: space.md,
    paddingTop: space['2xl']
  }
})
