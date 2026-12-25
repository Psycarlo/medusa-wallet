import { useState } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'

import MAppear from './MAppear'

type MStepProps = {
  /** Place of the step in its task */
  index: number
  style?: StyleProp<ViewStyle>
  children: React.ReactNode
}

/** One step of a task. The next one comes from the right, like the screens do,
 * and the one before from the left */
export default function MStep({ index, style, children }: MStepProps) {
  const [shown, setShown] = useState<{
    index: number
    from?: 'left' | 'right'
  }>({ index })
  if (index !== shown.index)
    setShown({ index, from: index > shown.index ? 'right' : 'left' })

  return (
    <MAppear key={index} still={!shown.from} from={shown.from} style={style}>
      {children}
    </MAppear>
  )
}
