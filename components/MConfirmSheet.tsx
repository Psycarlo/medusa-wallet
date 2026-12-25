import type { RefObject } from 'react'

import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'

import MBottomSheet, { type MSheetRef } from './MBottomSheet'
import MButton from './MButton'
import MText from './MText'

type MConfirmSheetProps = {
  ref: RefObject<MSheetRef | null>
  title: string
  description: string
  /** Text of the button that does it */
  confirm: string
  /** Text of the button that only closes it */
  cancel?: string
  loading?: boolean
  onConfirm: () => void
  /** Warnings that depend on the situation */
  children?: React.ReactNode
}

/** Asks before something that can't be undone */
export default function MConfirmSheet({
  ref,
  title,
  description,
  confirm,
  cancel,
  loading,
  onConfirm,
  children
}: MConfirmSheetProps) {
  const t = useT()

  return (
    <MBottomSheet ref={ref} title={title}>
      <MText color="muted">{description}</MText>
      {children}
      <MStack gap="xs">
        <MButton
          text={confirm}
          variant="danger"
          loading={loading}
          onPress={onConfirm}
        />
        <MButton
          text={cancel ?? t('cancel')}
          variant="ghost"
          onPress={() => ref.current?.dismiss()}
        />
      </MStack>
    </MBottomSheet>
  )
}
