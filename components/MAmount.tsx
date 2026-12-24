import useAmounts, { HIDDEN_AMOUNT } from '@/hooks/useAmounts'
import { useSettingsStore } from '@/store/settings'

import MText from './MText'

type MAmountProps = {
  sats: number
  sign?: '+' | '-'
  size?: React.ComponentProps<typeof MText>['size']
  weight?: React.ComponentProps<typeof MText>['weight']
  color?: React.ComponentProps<typeof MText>['color']
  /** Unit next to the number. Muted, unless the amount has a color */
  unitColor?: React.ComponentProps<typeof MText>['color']
  /** Follows the setting to hide amounts */
  hideable?: boolean
}

const UNIT_SIZES = {
  display: 'title',
  heading: 'title',
  title: 'body',
  body: 'caption',
  caption: 'caption'
} as const

/** A bitcoin amount in the unit of the user */
export default function MAmount({
  sats,
  sign,
  size = 'body',
  weight = 'medium',
  color = 'white',
  unitColor = 'muted',
  hideable = false
}: MAmountProps) {
  const amounts = useAmounts()
  const hidden = useSettingsStore((state) => state.hideAmounts) && hideable

  if (hidden)
    return (
      <MText size={size} weight={weight} color={color} numberOfLines={1}>
        {HIDDEN_AMOUNT}
      </MText>
    )

  return (
    <MText
      size={size}
      weight={weight}
      color={color}
      tabular
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
    >
      {sign}
      {amounts.bitcoin(sats)}{' '}
      <MText size={UNIT_SIZES[size]} weight={weight} color={unitColor}>
        {amounts.unit(sats)}
      </MText>
    </MText>
  )
}
