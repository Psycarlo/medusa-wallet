import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { MSheetRef } from '@/components/MBottomSheet'
import MChip from '@/components/MChip'
import MEmptyState from '@/components/MEmptyState'
import MPaymentList from '@/components/MPaymentList'
import MSegmented from '@/components/MSegmented'
import MSelectSheet from '@/components/MSelectSheet'
import MTextInput from '@/components/MTextInput'
import useHistory from '@/hooks/query/useHistory'
import useWallets from '@/hooks/query/useWallets'
import useDebounced from '@/hooks/useDebounced'
import useRefresh from '@/hooks/useRefresh'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MScreen from '@/layouts/MScreen'
import { screenPadding, space } from '@/styles'
import type { HistoryFilters } from '@/types/history'
import { getErrorKey } from '@/utils/errors'

const ALL_WALLETS = 'all'
const NOTHING: never[] = []

const NO_FILTERS: HistoryFilters = {
  search: '',
  direction: 'all',
  walletId: null,
  period: 'all'
}

export default function History() {
  const t = useT()
  const wallets = useWallets()
  const [filters, setFilters] = useState(NO_FILTERS)
  // The server is asked once the typing stops
  const settledSearch = useDebounced(filters.search)
  const history = useHistory({ ...filters, search: settledSearch })
  const { refreshing, handleRefresh } = useRefresh()
  const walletSheetRef = useRef<MSheetRef>(null)
  const periodSheetRef = useRef<MSheetRef>(null)

  const { search, direction, walletId, period } = filters
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS)
  const walletName = wallets.find(({ id }) => id === walletId)?.name

  function change(changes: Partial<HistoryFilters>) {
    setFilters((current) => ({ ...current, ...changes }))
  }

  function getEmptyState() {
    if (history.isError)
      return (
        <MEmptyState
          icon="wifiOff"
          title={t('paymentsNotLoaded')}
          description={t(getErrorKey(history.error))}
          action={{ text: t('tryAgain'), onPress: () => history.refetch() }}
        />
      )
    if (isFiltered)
      return (
        <MEmptyState
          icon="search"
          title={t('nothingFound')}
          action={{
            text: t('clearFilters'),
            onPress: () => setFilters(NO_FILTERS)
          }}
        />
      )
    return (
      <MEmptyState
        icon="jellyfish"
        title={t('noPayments')}
        description={t('noPaymentsDescription')}
      />
    )
  }

  return (
    <MScreen title={t('activity')} scroll={false}>
      <View style={styles.filters}>
        <MTextInput
          icon="search"
          placeholder={t('searchPayments')}
          accessibilityLabel={t('searchPayments')}
          value={search}
          autoCorrect={false}
          returnKeyType="search"
          onChangeText={(text) => change({ search: text })}
          clear={{
            label: t('clearSearch'),
            onPress: () => change({ search: '' })
          }}
        />
        <MSegmented
          value={direction}
          options={[
            { value: 'all', label: t('all') },
            { value: 'in', label: t('received') },
            { value: 'out', label: t('sent') }
          ]}
          onChange={(value) => change({ direction: value })}
        />
        <MRow>
          {wallets.length > 1 && (
            <MChip
              text={walletName ?? t('allWallets')}
              icon="chevronDown"
              highlighted={walletId !== null}
              onPress={() => walletSheetRef.current?.present()}
            />
          )}
          <MChip
            text={t(`periods.${period}`)}
            icon="chevronDown"
            highlighted={period !== 'all'}
            onPress={() => periodSheetRef.current?.present()}
          />
        </MRow>
      </View>
      <MPaymentList
        transactions={history.data ?? NOTHING}
        wallets={wallets}
        loading={history.isPending}
        empty={getEmptyState()}
        bottomSpace={space['2xl']}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetching)
            history.fetchNextPage()
        }}
        loadingMore={history.isFetchingNextPage}
      />
      <MSelectSheet
        ref={walletSheetRef}
        title={t('selectWallet')}
        options={[
          { id: ALL_WALLETS, name: t('allWallets') },
          ...wallets.map(({ id, name }) => ({ id, name }))
        ]}
        selectedId={walletId ?? ALL_WALLETS}
        onSelect={(id) => change({ walletId: id === ALL_WALLETS ? null : id })}
      />
      <MSelectSheet
        ref={periodSheetRef}
        title={t('period')}
        options={(['all', 'week', 'month', 'year'] as const).map((id) => ({
          id,
          name: t(`periods.${id}`)
        }))}
        selectedId={period}
        onSelect={(id) => change({ period: id })}
      />
    </MScreen>
  )
}

const styles = StyleSheet.create({
  filters: {
    gap: space.sm,
    paddingHorizontal: screenPadding,
    paddingBottom: space.xs
  }
})
