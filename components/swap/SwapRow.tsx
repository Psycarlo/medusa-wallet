import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import MAmount from '@/components/MAmount'
import MIcon from '@/components/MIcon'
import MPressable from '@/components/MPressable'
import MText from '@/components/MText'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import {
  getSwapSats,
  isDepositEnough,
  isFinished,
  type Swap
} from '@/machines/swap'
import { Colors, radius, space } from '@/styles'
import { getSwapStatus, getSwapTitle } from '@/utils/swap'

/** A swap in a list. Opens it */
export default function SwapRow({ swap }: { swap: Swap }) {
  const t = useT()
  const router = useRouter()
  const format = useFormat()

  const { id, target, stage, problem, createdAt } = swap
  const isRunning = !isFinished(swap)
  const status = t(getSwapStatus(swap))
  const hasToDeposit = stage === 'depositing' && !isDepositEnough(swap)
  const needsUser = isRunning && (!!problem || hasToDeposit)

  return (
    <MPressable
      pressedScale={0.985}
      onPress={() =>
        router.navigate({ pathname: '/swap/[id]', params: { id } })
      }
      style={styles.row}
    >
      <View style={styles.icon}>
        <MIcon
          name={target.type === 'address' ? 'bitcoin' : 'zap'}
          size={18}
          color={stage === 'cancelled' ? Colors.muted : Colors.bitcoin}
        />
      </View>
      <View style={styles.texts}>
        <MText weight="medium" numberOfLines={1}>
          {t(getSwapTitle(swap))}
        </MText>
        <MText
          size="caption"
          color={problem ? 'danger' : needsUser ? 'bitcoin' : 'muted'}
          numberOfLines={1}
        >
          {isRunning ? status : `${status} · ${format.dateTime(createdAt)}`}
        </MText>
      </View>
      <MAmount
        sats={getSwapSats(swap)}
        color={stage === 'cancelled' ? 'muted' : 'white'}
        hideable
      />
      {isRunning && (
        <MIcon name="chevronRight" size={18} color={Colors.muted} />
      )}
    </MPressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  texts: {
    flex: 1
  }
})
