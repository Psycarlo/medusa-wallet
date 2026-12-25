import { type RefObject, useState } from 'react'

import useT from '@/hooks/useT'

import MBottomSheet, { type MSheetRef } from './MBottomSheet'
import MButton from './MButton'
import MTextInput from './MTextInput'

type MTextSheetProps = {
  ref: RefObject<MSheetRef | null>
  title: string
  value: string
  onSave: (value: string) => void
  /** Why the text can't be saved, nothing when it can */
  validate?: (value: string) => string | undefined
  loading?: boolean
  description?: string
} & Pick<
  React.ComponentProps<typeof MTextInput>,
  'placeholder' | 'maxLength' | 'keyboardType' | 'autoCapitalize'
>

/** One text to write: a note, a name, an address */
export default function MTextSheet({
  ref,
  title,
  value,
  onSave,
  validate,
  loading = false,
  description,
  ...inputProps
}: MTextSheetProps) {
  const t = useT()
  // `null` until something is written, so it follows `value`
  const [draft, setDraft] = useState<string | null>(null)

  const text = draft ?? value
  const problem = draft === null ? undefined : validate?.(text)

  function handleSave() {
    onSave(text.trim())
  }

  return (
    <MBottomSheet ref={ref} title={title} onClose={() => setDraft(null)}>
      <MTextInput
        inBottomSheet
        autoFocus
        value={text}
        onChangeText={setDraft}
        hint={problem ?? description}
        invalid={!!problem}
        returnKeyType="done"
        onSubmitEditing={problem ? undefined : handleSave}
        {...inputProps}
      />
      <MButton
        text={t('save')}
        disabled={!!problem}
        loading={loading}
        onPress={handleSave}
      />
    </MBottomSheet>
  )
}
