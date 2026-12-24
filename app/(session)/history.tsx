import { useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'

import type { MSheetRef } from '@/components/MBottomSheet'
import MEmptyState from '@/components/MEmptyState'
import MIcon from '@/components/MIcon'
import MPaymentList from '@/components/MPaymentList'
import MPressable from '@/components/MPressable'
import MSegmented from '@/components/MSegmented'
import MSelectSheet from '@/components/MSelectSheet'
import MText from '@/components/MText'
import MTextInput from '@/components/MTextInput'
import useHistory from '@/hooks/query/useHistory'
import useWallets from '@/hooks/query/useWallets'
import useDebounced from '@/hooks/useDebounced'
import useRefresh from '@/hooks/useRefresh'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MScreen from '@/layouts/MScreen'
import { Colors, radius, screenPadding, space } from '@/styles'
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

/** They are lower than what a finger needs */
const FILTER_SLOP = { top: 4, bottom: 4 }

type FilterProps = { text: string; active: boolean; onPress: () => void }

function Filter({ text, active, onPress }: FilterProps) {
  return (
    <MPressable
      accessibilityLabel={text}
      hitSlop={FILTER_SLOP}
      onPress={onPress}
      style={[styles.filter, active && styles.activeFilter]}
    >
      <MText
        size="caption"
        weight="medium"
        color={active ? 'bitcoin' : 'muted'}
        numberOfLines={1}
        style={styles.filterText}
      >
        {text}
      </MText>
      <MIcon
        name="chevronDown"
        size={14}
        color={active ? Colors.bitcoin : Colors.muted}
      />
    </MPressable>
  )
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
            <Filter
              text={walletName ?? t('allWallets')}
              active={walletId !== null}
              onPress={() => walletSheetRef.current?.present()}
            />
          )}
          <Filter
            text={t(`periods.${period}`)}
            active={period !== 'all'}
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
  },
  filter: {
    minHeight: 36,
    maxWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xxs,
    paddingHorizontal: space.sm,
    borderRadius: radius.full,
    backgroundColor: Colors.raised
  },
  activeFilter: {
    backgroundColor: Colors.bitcoinSoft
  },
  filterText: {
    flexShrink: 1
  }
})
