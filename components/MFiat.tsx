import useAmounts, { HIDDEN_AMOUNT } from '@/hooks/useAmounts'
import { useSettingsStore } from '@/store/settings'

import MText from './MText'

type MFiatProps = {
  sats: number
  hideable?: boolean
} & Pick<React.ComponentProps<typeof MText>, 'color' | 'size' | 'weight'>

/** Value of an amount today. Takes its place even while it is unknown */
export default function MFiat({
  sats,
  hideable = false,
  color = 'muted',
  ...props
}: MFiatProps) {
  const amounts = useAmounts()
  const hidden = useSettingsStore((state) => state.hideAmounts) && hideable

  return (
    <MText color={color} tabular numberOfLines={1} {...props}>
      {hidden ? HIDDEN_AMOUNT : (amounts.fiat(sats) ?? ' ')}
    </MText>
  )
}
