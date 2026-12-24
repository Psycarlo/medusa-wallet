import { RefreshControl } from 'react-native'

import MCard from '@/components/MCard'
import MEmptyState from '@/components/MEmptyState'
import MText from '@/components/MText'
import SwapDirection from '@/components/swap/SwapDirection'
import SwapGate from '@/components/swap/SwapGate'
import SwapPhone from '@/components/swap/SwapPhone'
import SwapRow from '@/components/swap/SwapRow'
import useRefresh from '@/hooks/useRefresh'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import MTabScreen from '@/layouts/MTabScreen'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { Colors } from '@/styles'

export default function Bridge() {
  const t = useT()
  const { refreshing, handleRefresh } = useRefresh()
  const active = useSwapsStore(getActiveSwap)
  const swaps = useSwapsStore((state) => state.swaps)
  const finished = active ? swaps.slice(1) : swaps

  return (
    <MTabScreen
      title={t('bridge')}
      description={t('swap.description')}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
          tintColor={Colors.bitcoin}
          colors={[Colors.bitcoin]}
          progressBackgroundColor={Colors.raised}
        />
      }
    >
      <SwapGate>
        {active && (
          <MCard title={t('swap.running')} list>
            <SwapRow swap={active} />
          </MCard>
        )}
        <MStack gap="sm">
          <SwapDirection direction="toOnchain" disabled={!!active} />
          <SwapDirection direction="toLightning" disabled={!!active} />
          {active && (
            <MText size="caption" color="muted" center>
              {t('swap.oneAtATimeDescription')}
            </MText>
          )}
        </MStack>
        {!active && <SwapPhone />}
        {swaps.length === 0 && (
          <MEmptyState
            icon="history"
            title={t('swap.empty')}
            description={t('swap.emptyDescription')}
          />
        )}
        {finished.length > 0 && (
          <MCard title={t('swap.history')} list>
            {finished.map((swap) => (
              <SwapRow key={swap.id} swap={swap} />
            ))}
          </MCard>
        )}
      </SwapGate>
    </MTabScreen>
  )
}
