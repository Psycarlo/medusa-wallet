import MCard from '@/components/MCard'
import MDetail from '@/components/MDetail'
import MSkeleton from '@/components/MSkeleton'
import { BLOCK_MINUTES } from '@/config/swaps'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import type { SwapSource, SwapTarget } from '@/machines/swap'
import type { SwapQuote as Quote } from '@/swaps/quote'

type SwapQuoteProps = {
  /** `null` while the server is asked */
  quote: Quote | null
  sats: number
  source: SwapSource
  target: SwapTarget['type']
  /** Sats of before that go in the same payout */
  held: number
  /** Blocks that a deposit has to wait for */
  confirmations: number
}

const MINUTES_IN_HOUR = 60

/** What every quote has */
const LOADING_ROWS = {
  deposit: [
    'swap.quote.leavesDeposit',
    'swap.quote.serverFee',
    'swap.quote.time'
  ],
  other: ['swap.quote.leaves', 'swap.quote.serverFee', 'swap.quote.time']
} as const

/** What each one takes, and how long it is. The rest is in `SwapTotal` */
export default function SwapQuote({
  quote,
  sats,
  source,
  target,
  held,
  confirmations
}: SwapQuoteProps) {
  const t = useT()

  const amounts = useAmounts()

  /** The deposit has to get old first, and any transaction has to confirm */
  function getDuration() {
    const blocks =
      (source === 'deposit' ? confirmations : 0) +
      (target === 'address' ? 1 : 0)
    const minutes = blocks * BLOCK_MINUTES
    if (minutes === 0) return t('swap.quote.seconds')
    return minutes < MINUTES_IN_HOUR
      ? t('swap.quote.minutes', { count: minutes })
      : t('swap.quote.hours', { count: Math.round(minutes / MINUTES_IN_HOUR) })
  }

  if (!quote)
    return (
      <MCard list>
        {LOADING_ROWS[source === 'deposit' ? 'deposit' : 'other'].map((row) => (
          <MDetail key={row} label={t(row)}>
            <MSkeleton width={96} height={14} />
          </MDetail>
        ))}
      </MCard>
    )

  const { lightningFee, serverFee, minerFee } = quote

  return (
    <MCard list>
      {source === 'wallet' && (
        <MDetail label={t('swap.quote.leaves')}>
          {t('feeUpTo', { amount: amounts.withUnit(sats + lightningFee) })}
        </MDetail>
      )}
      {source === 'deposit' && (
        <MDetail label={t('swap.quote.leavesDeposit')}>
          {amounts.withUnit(sats)}
        </MDetail>
      )}
      {lightningFee > 0 && (
        <MDetail label={t('swap.quote.lightningFee')}>
          {t('feeUpTo', { amount: amounts.withUnit(lightningFee) })}
        </MDetail>
      )}
      <MDetail label={t('swap.quote.serverFee')}>
        {amounts.withUnit(serverFee)}
      </MDetail>
      {minerFee > 0 && (
        <MDetail label={t('swap.quote.minerFee')}>
          {amounts.withUnit(minerFee)}
        </MDetail>
      )}
      {held > 0 && source !== 'phone' && (
        <MDetail label={t('swap.quote.held')}>
          {`+${amounts.withUnit(held)}`}
        </MDetail>
      )}
      <MDetail label={t('swap.quote.time')}>{getDuration()}</MDetail>
    </MCard>
  )
}
