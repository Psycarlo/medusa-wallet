import { useLocalSearchParams, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import MBalance from '@/components/MBalance'
import MEmptyState from '@/components/MEmptyState'
import MIconButton from '@/components/MIconButton'
import MPaymentActions from '@/components/MPaymentActions'
import MPaymentList from '@/components/MPaymentList'
import useHistory from '@/hooks/query/useHistory'
import useWallets from '@/hooks/query/useWallets'
import useRefresh from '@/hooks/useRefresh'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import { space } from '@/styles'
import { getErrorKey } from '@/utils/errors'

const NOTHING: never[] = []

export default function WalletScreen() {
  const t = useT()
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const wallet = useWallets().find((item) => item.id === id)
  const history = useHistory({
    search: '',
    direction: 'all',
    walletId: id,
    period: 'all'
  })
  const { refreshing, handleRefresh } = useRefresh()

  if (!wallet)
    return (
      <MScreen>
        <MEmptyState icon="wallet" title={t('walletNotFound')} />
      </MScreen>
    )

  return (
    <MScreen
      title={wallet.name}
      scroll={false}
      right={
        <MIconButton
          icon="sliders"
          label={t('walletSettings')}
          onPress={() =>
            router.navigate({
              pathname: '/wallet/[id]/settings',
              params: { id }
            })
          }
        />
      }
    >
      <MPaymentList
        transactions={history.data ?? NOTHING}
        wallets={[wallet]}
        loading={history.isPending}
        header={
          <View style={styles.header}>
            <MBalance label={t('balance')} sats={wallet.balance} />
            <MPaymentActions walletId={id} />
          </View>
        }
        empty={
          history.isError ? (
            <MEmptyState
              icon="wifiOff"
              title={t('paymentsNotLoaded')}
              description={t(getErrorKey(history.error))}
              action={{ text: t('tryAgain'), onPress: () => history.refetch() }}
            />
          ) : (
            <MEmptyState
              icon="jellyfish"
              title={t('noPayments')}
              description={t('noPaymentsDescription')}
            />
          )
        }
        bottomSpace={space['2xl']}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetching)
            history.fetchNextPage()
        }}
        loadingMore={history.isFetchingNextPage}
      />
    </MScreen>
  )
}

const styles = StyleSheet.create({
  header: {
    gap: space.lg,
    paddingBottom: space.xs
  }
})
