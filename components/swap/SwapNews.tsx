import { useRouter } from 'expo-router'

import MCard from '@/components/MCard'
import MListItem from '@/components/MListItem'
import useAmounts from '@/hooks/useAmounts'
import useSwapNews from '@/hooks/useSwapNews'
import useT from '@/hooks/useT'

import SwapRow from './SwapRow'

/** For Home: why the balance is lower, and what still needs the app */
export default function SwapNews() {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const { active, waiting } = useSwapNews()

  if (active)
    return (
      <MCard list>
        <SwapRow swap={active} />
      </MCard>
    )
  if (waiting === 0) return null

  return (
    <MCard list>
      <MListItem
        icon="coins"
        title={t('swap.phone.notice', { amount: amounts.balance(waiting) })}
        subtitle={t('swap.phone.waiting')}
        onPress={() => router.navigate('/bridge')}
      />
    </MCard>
  )
}
