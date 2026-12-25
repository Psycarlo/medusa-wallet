import { StyleSheet, View } from 'react-native'

import useT from '@/hooks/useT'
import { radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

type NumPadKey = number | 'DEL' | 'DECIMAL' | 'BIOMETRIC'

const DIGIT_ROWS = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9]
]

type MNumPadProps = {
  /** What is next to the 0 */
  extraKey?: 'DECIMAL' | 'BIOMETRIC'
  onKeyPress: (key: NumPadKey) => void
}

export default function MNumPad({ extraKey, onKeyPress }: MNumPadProps) {
  const t = useT()

  const rows: (NumPadKey | undefined)[][] = [
    ...DIGIT_ROWS,
    [extraKey, 0, 'DEL']
  ]

  function handlePress(key: NumPadKey) {
    haptics.tap()
    onKeyPress(key)
  }

  function getLabel(key: NumPadKey) {
    if (key === 'DEL') return t('delete')
    if (key === 'DECIMAL') return t('decimalPoint')
    if (key === 'BIOMETRIC') return t('biometric')
    return String(key)
  }

  function renderKey(key: NumPadKey) {
    if (key === 'DEL') return <MIcon name="delete" size={26} />
    if (key === 'BIOMETRIC') return <MIcon name="fingerprint" size={28} />
    return (
      <MText size="heading" weight="medium" style={styles.digit}>
        {key === 'DECIMAL' ? '.' : key}
      </MText>
    )
  }

  return (
    <View style={styles.pad}>
      {rows.map((row) => (
        <View key={row.join()} style={styles.row}>
          {row.map((key) =>
            key === undefined ? (
              <View key="empty" style={styles.key} />
            ) : (
              <MPressable
                key={key}
                accessibilityLabel={getLabel(key)}
                pressedScale={0.9}
                onPress={() => handlePress(key)}
                style={styles.key}
              >
                {renderKey(key)}
              </MPressable>
            )
          )}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  pad: {
    gap: space.xxs
  },
  row: {
    flexDirection: 'row',
    gap: space.xs
  },
  key: {
    flex: 1,
    height: 60,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center'
  },
  digit: {
    fontSize: 28,
    lineHeight: 34
  }
})

export type { NumPadKey }
