import { useRouter } from 'expo-router'
import { StyleSheet } from 'react-native'

import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'

import MButton from './MButton'

type MPaymentActionsProps = {
  /** Without it the screens start with the default wallet */
  walletId?: string
}

export default function MPaymentActions({ walletId }: MPaymentActionsProps) {
  const t = useT()
  const router = useRouter()
  const params = walletId ? { walletId } : {}

  return (
    <MRow gap="sm">
      <MButton
        text={t('receive')}
        icon="arrowDown"
        style={styles.button}
        onPress={() => router.navigate({ pathname: '/receive', params })}
      />
      <MButton
        text={t('send')}
        icon="arrowUp"
        variant="secondary"
        style={styles.button}
        onPress={() => router.navigate({ pathname: '/send', params })}
      />
    </MRow>
  )
}

const styles = StyleSheet.create({
  button: {
    flex: 1
  }
})
