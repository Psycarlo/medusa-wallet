import { StyleSheet, View } from 'react-native'

import MCard from '@/components/MCard'
import MIcon from '@/components/MIcon'
import MSpinner from '@/components/MSpinner'
import MText from '@/components/MText'
import useT from '@/hooks/useT'
import type { Swap } from '@/machines/swap'
import { Colors, radius, space } from '@/styles'
import { getSwapSteps } from '@/utils/swap'

type SwapStepsProps = {
  swap: Swap
  /** About the step that is happening, e.g. its confirmations */
  detail?: string
}

/** Where the swap is, in words that do not need to know how it works */
export default function SwapSteps({ swap, detail }: SwapStepsProps) {
  const t = useT()
  const { steps, current } = getSwapSteps(swap)

  return (
    <MCard>
      {steps.map((step, index) => {
        const isDone = index < current
        const isNow = index === current
        const isLast = index === steps.length - 1

        return (
          <View
            key={step}
            accessible
            accessibilityState={{ checked: isDone, busy: isNow }}
            style={styles.step}
          >
            <View style={styles.rail}>
              <View
                style={[
                  styles.mark,
                  isDone && styles.done,
                  isNow && styles.now
                ]}
              >
                {isDone && (
                  <MIcon name="check" size={14} color={Colors.onBitcoin} />
                )}
                {isNow && !swap.problem && <MSpinner color={Colors.bitcoin} />}
                {isNow && swap.problem && (
                  <MIcon name="triangleAlert" size={14} color={Colors.danger} />
                )}
              </View>
              {!isLast && (
                <View style={[styles.line, isDone && styles.lineDone]} />
              )}
            </View>
            <View style={[styles.texts, !isLast && styles.space]}>
              <MText
                weight={isNow ? 'semibold' : 'medium'}
                color={isNow || isDone ? 'white' : 'muted'}
              >
                {t(step)}
              </MText>
              {isNow && !!detail && (
                <MText size="caption" color="muted" tabular>
                  {detail}
                </MText>
              )}
            </View>
          </View>
        )
      })}
    </MCard>
  )
}

const MARK_SIZE = 28

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    gap: space.sm
  },
  rail: {
    alignItems: 'center'
  },
  mark: {
    width: MARK_SIZE,
    height: MARK_SIZE,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  done: {
    backgroundColor: Colors.bitcoin,
    borderColor: Colors.bitcoin
  },
  now: {
    borderColor: Colors.transparent,
    backgroundColor: Colors.bitcoinSoft
  },
  line: {
    flex: 1,
    width: 2,
    backgroundColor: Colors.pressed
  },
  lineDone: {
    backgroundColor: Colors.bitcoin
  },
  texts: {
    flex: 1,
    minHeight: MARK_SIZE,
    justifyContent: 'center'
  },
  space: {
    justifyContent: 'flex-start',
    paddingTop: space.xxs,
    paddingBottom: space.lg
  }
})
