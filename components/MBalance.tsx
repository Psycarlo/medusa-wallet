import { useIsFocused } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import useAmounts from '@/hooks/useAmounts'
import useRollingNumber from '@/hooks/useRollingNumber'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import { useSettingsStore } from '@/store/settings'
import { Colors, space } from '@/styles'
import haptics from '@/utils/haptics'

import MAmount from './MAmount'
import MChangingIcon from './MChangingIcon'
import MFiat from './MFiat'
import MPressable from './MPressable'
import MSkeleton from './MSkeleton'
import MText from './MText'

/** Until the screen that was on top is almost gone */
const ROLL_DELAY = 200

type LoadedProps = {
  label: string
  sats: number
}

function Loaded({ label, sats }: LoadedProps) {
  const t = useT()
  const amounts = useAmounts()
  // What came in while paying or receiving is seen when coming back
  const isFocused = useIsFocused()
  const shownSats = useRollingNumber(sats, {
    waits: !isFocused,
    delay: ROLL_DELAY
  })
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
        <MChangingIcon
          icon={{ name: 'eye', color: Colors.muted }}
          other={{ name: 'eyeOff', color: Colors.muted }}
          changed={hidden}
          size={16}
        />
      </MRow>
      <MAmount sats={shownSats} size="display" weight="bold" hideable />
      <MFiat sats={shownSats} size="title" hideable />
    </MPressable>
  )
}

type LoadingLineProps = {
  size: React.ComponentProps<typeof MText>['size']
  width: number
  height: number
}

/** As tall as the text that will be there */
function LoadingLine({ size, ...block }: LoadingLineProps) {
  return (
    <View style={styles.loading}>
      <MText size={size}> </MText>
      <View style={styles.block}>
        <MSkeleton {...block} />
      </View>
    </View>
  )
}

type MBalanceProps = {
  label: string
  /** `undefined` while nobody knows */
  sats: number | undefined
}

/** The large balance. Tapping it hides every amount */
export default function MBalance({ label, sats }: MBalanceProps) {
  if (sats !== undefined) return <Loaded label={label} sats={sats} />

  return (
    <View style={styles.balance}>
      <MText color="muted" weight="medium">
        {label}
      </MText>
      <LoadingLine size="display" width={220} height={36} />
      <LoadingLine size="title" width={96} height={16} />
    </View>
  )
}

const styles = StyleSheet.create({
  balance: {
    gap: space.xxs,
    paddingVertical: space.xs
  },
  loading: {
    justifyContent: 'center'
  },
  block: {
    position: 'absolute'
  }
})
