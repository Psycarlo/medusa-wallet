import { useLocalSearchParams, useRouter } from 'expo-router'

import MButton from '@/components/MButton'
import MEmptyState from '@/components/MEmptyState'
import SwapGate from '@/components/swap/SwapGate'
import SwapProgress from '@/components/swap/SwapProgress'
import SwapResult from '@/components/swap/SwapResult'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import { isFinished } from '@/machines/swap'
import { useSwapsStore } from '@/store/swaps'
import { getSwapTitle } from '@/utils/swap'

export default function SwapScreen() {
  const t = useT()
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const swap = useSwapsStore(({ swaps }) =>
    swaps.find((candidate) => candidate.id === id)
  )

  if (!swap)
    return (
      <MScreen leave="close">
        <MEmptyState icon="bridge" title={t('swap.notFound')} />
      </MScreen>
    )

  const finished = isFinished(swap)

  return (
    <SwapGate asScreen>
      <MScreen
        title={finished ? undefined : t(getSwapTitle(swap))}
        leave="close"
        footer={
          finished && (
            <MButton
              text={t('done')}
              onPress={() => router.dismissTo('/bridge')}
            />
          )
        }
      >
        {finished ? <SwapResult swap={swap} /> : <SwapProgress swap={swap} />}
      </MScreen>
    </SwapGate>
  )
}
