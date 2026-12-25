import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'

import MButton from '@/components/MButton'
import MEmptyState from '@/components/MEmptyState'
import MStep from '@/components/MStep'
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

  const finished = !!swap && isFinished(swap)
  const [wasFinished] = useState(finished)

  if (!swap)
    return (
      <MScreen leave="close">
        <MEmptyState icon="bridge" title={t('swap.notFound')} />
      </MScreen>
    )

  return (
    <SwapGate asScreen>
      <MStep fill ends={finished} index={finished ? 1 : 0}>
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
          {finished ? (
            <SwapResult swap={swap} fresh={!wasFinished} />
          ) : (
            <SwapProgress swap={swap} />
          )}
        </MScreen>
      </MStep>
    </SwapGate>
  )
}
