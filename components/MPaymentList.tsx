import { FlashList, type FlashListRef } from '@shopify/flash-list'
import { useRouter, useScrollToTop } from 'expo-router'
import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'

import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import useToday from '@/hooks/useToday'
import { radius, screenPadding, space } from '@/styles'
import type { Transaction } from '@/types/transaction'
import type { Wallet } from '@/types/wallet'
import {
  getTransactionKey,
  groupByDay,
  type HistoryItem,
  isSameDay
} from '@/utils/history'

import MPaymentRow from './MPaymentRow'
import MRefreshControl from './MRefreshControl'
import MSkeleton from './MSkeleton'
import MSpinner from './MSpinner'
import MText from './MText'

const SKELETON_ROWS = ['first', 'second', 'third', 'fourth']
/** All that fits in a screen, so the rows do not come two by two */
const FIRST_ROWS = { initialDrawBatchSize: 14 }

type MPaymentListProps = {
  transactions: Transaction[]
  /** Names are shown when there is more than one */
  wallets: Wallet[]
  /** Nothing to show yet */
  loading: boolean
  /** What to say without payments */
  empty: React.ReactElement
  header?: React.ReactElement
  bottomSpace: number
  refreshing: boolean
  onRefresh: () => void
  onEndReached?: () => void
  loadingMore?: boolean
}

function Day({ timestamp }: { timestamp: number }) {
  const t = useT()
  const format = useFormat()
  const today = useToday()

  function getLabel() {
    if (isSameDay(timestamp, today)) return t('today')
    if (isSameDay(timestamp, today - 1)) return t('yesterday')
    return format.date(timestamp)
  }

  return (
    <MText
      accessibilityRole="header"
      size="caption"
      weight="medium"
      color="muted"
      style={styles.day}
    >
      {getLabel()}
    </MText>
  )
}

/** With the place of the first day, so they do not move when they come */
function LoadingRows() {
  return (
    <>
      <View style={styles.day}>
        <MText size="caption"> </MText>
      </View>
      {SKELETON_ROWS.map((row) => (
        <View key={row} style={styles.loadingRow}>
          <MSkeleton width={40} height={40} radius={radius.full} />
          <View style={styles.loadingTexts}>
            <MSkeleton width="55%" height={14} />
            <MSkeleton width="30%" height={12} />
          </View>
          <MSkeleton width={72} height={14} />
        </View>
      ))}
    </>
  )
}

/** Payments by day. Also the whole scroll of the screens that have one */
export default function MPaymentList({
  transactions,
  wallets,
  loading,
  empty,
  header,
  bottomSpace,
  refreshing,
  onRefresh,
  onEndReached,
  loadingMore = false
}: MPaymentListProps) {
  const router = useRouter()
  const listRef = useRef<FlashListRef<HistoryItem>>(null)
  // In a tab, pressing it again
  useScrollToTop(listRef)
  const items = groupByDay(transactions)

  function renderItem({ item }: { item: HistoryItem }) {
    if (item.type === 'day') return <Day timestamp={item.timestamp} />

    const { id, type, walletId } = item.transaction
    return (
      <MPaymentRow
        transaction={item.transaction}
        walletName={
          wallets.length > 1
            ? wallets.find((wallet) => wallet.id === walletId)?.name
            : undefined
        }
        onPress={() =>
          router.navigate({
            pathname: '/transaction/[id]',
            params: { id, type, walletId }
          })
        }
      />
    )
  }

  return (
    <FlashList
      ref={listRef}
      data={items}
      renderItem={renderItem}
      keyExtractor={(item) =>
        item.type === 'day'
          ? `day:${item.timestamp}`
          : getTransactionKey(item.transaction)
      }
      getItemType={(item) => item.type}
      ListHeaderComponent={header}
      ListEmptyComponent={loading ? <LoadingRows /> : empty}
      ListFooterComponent={
        loadingMore ? (
          <View style={styles.footer}>
            <MSpinner />
          </View>
        ) : null
      }
      overrideProps={FIRST_ROWS}
      // New payments go on top, where they can be seen
      maintainVisibleContentPosition={{ disabled: true }}
      refreshControl={
        <MRefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: screenPadding,
        paddingBottom: bottomSpace
      }}
    />
  )
}

const styles = StyleSheet.create({
  day: {
    paddingTop: space.md,
    paddingBottom: space.xxs
  },
  loadingRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm
  },
  loadingTexts: {
    flex: 1,
    gap: space.xs
  },
  footer: {
    paddingVertical: space.lg
  }
})
