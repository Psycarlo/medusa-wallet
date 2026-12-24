import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import MBalance from '@/components/MBalance'
import MButton from '@/components/MButton'
import MEmptyState from '@/components/MEmptyState'
import MNotice from '@/components/MNotice'
import MPaymentActions from '@/components/MPaymentActions'
import MPaymentList from '@/components/MPaymentList'
import MPaymentRow from '@/components/MPaymentRow'
import MReminder from '@/components/MReminder'
import MSkeleton from '@/components/MSkeleton'
import MText from '@/components/MText'
import MWalletCarousel from '@/components/MWalletCarousel'
import SwapNews from '@/components/swap/SwapNews'
import usePendingPayments from '@/hooks/query/usePendingPayments'
import useRecentPayments from '@/hooks/query/useRecentPayments'
import useUser from '@/hooks/query/useUser'
import useOnline from '@/hooks/useOnline'
import useRefresh from '@/hooks/useRefresh'
import useT from '@/hooks/useT'
import useTabBarSpace from '@/hooks/useTabBarSpace'
import MRow from '@/layouts/MRow'
import MStack from '@/layouts/MStack'
import { space } from '@/styles'
import { getErrorKey } from '@/utils/errors'
import { getTransactionKey } from '@/utils/history'
import { getTotalBalance } from '@/utils/wallet'

const NOTHING: never[] = []

export default function Home() {
  const t = useT()
  const router = useRouter()
  const online = useOnline()
  const { top } = useSafeAreaInsets()
  const bottomSpace = useTabBarSpace()

  const user = useUser()
  const recent = useRecentPayments()
  const pending = usePendingPayments()
  const { refreshing, handleRefresh } = useRefresh()

  const wallets = user.data?.wallets ?? NOTHING
  const loading = !user.data && !user.isError
  const failed = !user.data && user.isError
  const outdated = !!user.data && (!online || user.isError)

  const header = (
    <View style={[styles.header, { paddingTop: top + space.md }]}>
      {loading ? (
        <MStack gap="sm">
          <MSkeleton width={110} height={16} />
          <MSkeleton width={230} height={44} />
          <MSkeleton width={90} height={18} />
        </MStack>
      ) : (
        <MBalance label={t('totalBalance')} sats={getTotalBalance(wallets)} />
      )}
      <MPaymentActions />
      {/* Below the buttons, which stay where the finger expects them */}
      {outdated && (
        <MNotice
          icon="wifiOff"
          text={online ? t('serverNotAnswering') : t('offline')}
        />
      )}
      <SwapNews />
      <MWalletCarousel wallets={wallets} loading={loading} />
      <MReminder />
      {pending.length > 0 && (
        <View>
          <MText accessibilityRole="header" size="title" weight="semibold">
            {t('onTheirWay')}
          </MText>
          {pending.map((transaction) => (
            <MPaymentRow
              key={getTransactionKey(transaction)}
              transaction={transaction}
              onPress={() =>
                router.navigate({
                  pathname: '/transaction/[id]',
                  params: {
                    id: transaction.id,
                    type: transaction.type,
                    walletId: transaction.walletId
                  }
                })
              }
            />
          ))}
        </View>
      )}
      <MRow justify="space-between">
        <MText accessibilityRole="header" size="title" weight="semibold">
          {t('activity')}
        </MText>
        {!!recent.data?.length && (
          <MButton
            text={t('seeAll')}
            size="small"
            variant="ghost"
            style={styles.seeAll}
            onPress={() => router.navigate('/history')}
          />
        )}
      </MRow>
    </View>
  )

  if (failed)
    return (
      <View style={styles.failed}>
        <MEmptyState
          icon="wifiOff"
          title={t('walletNotLoaded')}
          description={t(getErrorKey(user.error))}
          action={{
            text: t('tryAgain'),
            loading: user.isFetching,
            onPress: () => user.refetch()
          }}
        />
      </View>
    )

  return (
    <MPaymentList
      transactions={recent.data ?? NOTHING}
      wallets={wallets}
      loading={loading || recent.isPending}
      header={header}
      empty={
        <MEmptyState
          icon="jellyfish"
          title={t('noPayments')}
          description={t('noPaymentsDescription')}
        />
      }
      bottomSpace={bottomSpace}
      refreshing={refreshing}
      onRefresh={handleRefresh}
    />
  )
}

const styles = StyleSheet.create({
  header: {
    gap: space.lg
  },
  // Its text ends where everything else does
  seeAll: {
    marginRight: -space.md
  },
  failed: {
    flex: 1,
    justifyContent: 'center',
    padding: space.lg
  }
})
