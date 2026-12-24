import type { RefObject } from 'react'

import useAmountInput from '@/hooks/useAmountInput'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'

import MAmountForm from './MAmountForm'
import MBottomSheet, { type MSheetRef } from './MBottomSheet'
import MButton from './MButton'

type MAmountSheetProps = {
  ref: RefObject<MSheetRef | null>
  title: string
  /** Sats */
  value: number
  /** Sats */
  limits?: { min: number; max: number }
  /** Shows a button for the largest amount */
  canUseMax?: boolean
  onSave: (sats: number) => void
}

function AmountEditor({
  value,
  limits,
  canUseMax = false,
  onSave
}: Omit<MAmountSheetProps, 'ref' | 'title'>) {
  const t = useT()
  const amounts = useAmounts()
  const input = useAmountInput(value)

  const { sats } = input
  const inRange = !limits || (sats >= limits.min && sats <= limits.max)

  return (
    <>
      <MAmountForm
        input={input}
        max={canUseMax && limits ? Math.max(limits.max, 0) : undefined}
        invalid={sats > 0 && !inRange}
        hint={
          limits &&
          (Number.isFinite(limits.max)
            ? t('amountRange', {
                min: amounts.withUnit(limits.min),
                max: amounts.withUnit(limits.max)
              })
            : t('amountMin', { amount: amounts.withUnit(limits.min) }))
        }
      />
      <MButton
        text={t('confirm')}
        disabled={sats === 0 || !inRange}
        onPress={() => onSave(sats)}
      />
    </>
  )
}

/** An amount over a screen that shows something else */
export default function MAmountSheet({
  ref,
  title,
  ...editor
}: MAmountSheetProps) {
  return (
    <MBottomSheet ref={ref} title={title}>
      <AmountEditor {...editor} />
    </MBottomSheet>
  )
}
