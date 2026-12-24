import { StyleSheet } from 'react-native'

import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import { useSettingsStore } from '@/store/settings'
import { Colors, space } from '@/styles'
import haptics from '@/utils/haptics'

import MAmount from './MAmount'
import MFiat from './MFiat'
import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

type MBalanceProps = {
  label: string
  sats: number
}

/** The large balance. Tapping it hides every amount */
export default function MBalance({ label, sats }: MBalanceProps) {
  const t = useT()
  const amounts = useAmounts()
  const hidden = useSettingsStore((state) => state.hideAmounts)
  const toggleHideAmounts = useSettingsStore((state) => state.toggleHideAmounts)

  return (
    <MPressable
      accessibilityLabel={
        hidden ? label : `${label}, ${amounts.withUnit(sats)}`
      }
      accessibilityHint={hidden ? t('showAmounts') : t('hideAmounts')}
      pressedScale={0.985}
      onPress={() => {
        haptics.select()
        toggleHideAmounts()
      }}
      style={styles.balance}
    >
      <MRow gap="xs">
        <MText color="muted" weight="medium">
          {label}
        </MText>
        <MIcon
          name={hidden ? 'eyeOff' : 'eye'}
          size={16}
          color={Colors.muted}
        />
      </MRow>
      <MAmount sats={sats} size="display" weight="bold" hideable />
      <MFiat sats={sats} size="title" hideable />
    </MPressable>
  )
}

const styles = StyleSheet.create({
  balance: {
    gap: space.xxs,
    paddingVertical: space.xs
  }
})
