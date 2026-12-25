import type { RefObject } from 'react'

import { Colors } from '@/styles'
import haptics from '@/utils/haptics'

import MBottomSheet, { type MSheetRef } from './MBottomSheet'
import MCard from './MCard'
import MIcon from './MIcon'
import MListItem from './MListItem'

type MSelectSheetProps<Id extends string> = {
  ref: RefObject<MSheetRef | null>
  title: string
  options: { id: Id; name: string; info?: string }[]
  selectedId: Id | null
  onSelect: (id: Id) => void
}

/** One choice between many */
export default function MSelectSheet<Id extends string>({
  ref,
  title,
  options,
  selectedId,
  onSelect
}: MSelectSheetProps<Id>) {
  function handleSelect(id: Id) {
    haptics.select()
    onSelect(id)
    ref.current?.dismiss()
  }

  return (
    <MBottomSheet ref={ref} title={title}>
      <MCard list>
        {options.map(({ id, name, info }) => (
          <MListItem
            key={id}
            title={name}
            subtitle={info}
            onPress={() => handleSelect(id)}
            trailing={
              id === selectedId ? (
                <MIcon name="check" color={Colors.bitcoin} />
              ) : (
                <></>
              )
            }
          />
        ))}
      </MCard>
    </MBottomSheet>
  )
}
