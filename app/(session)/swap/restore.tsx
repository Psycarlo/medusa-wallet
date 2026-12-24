import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { toast } from 'sonner-native'

import { refreshPayments } from '@/api/queryClient'
import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MConfirmSheet from '@/components/MConfirmSheet'
import MEmptyState from '@/components/MEmptyState'
import MNotice from '@/components/MNotice'
import MText from '@/components/MText'
import MTextInput from '@/components/MTextInput'
import SwapGate from '@/components/swap/SwapGate'
import { PHRASE_WORDS } from '@/config/swaps'
import useAccountId from '@/hooks/useAccountId'
import useSecretScreen from '@/hooks/useSecretScreen'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { restoreSwaps } from '@/swaps'
import { getSwapErrorKey } from '@/swaps/errors'
import haptics from '@/utils/haptics'

/** Phrases get numbers, line breaks and capital letters when they are copied */
function getWords(text: string) {
  return text.toLowerCase().match(/[a-z]+/g) ?? []
}

function RestoreForm() {
  const t = useT()
  const router = useRouter()
  const accountId = useAccountId()
  const [text, setText] = useState('')
  // Before the first swap there is nothing that somebody could miss
  const hasSwapped = useSwapsStore(({ swaps }) => swaps.length > 0)
  const confirmRef = useRef<MSheetRef>(null)
  const words = getWords(text)
  useSecretScreen()

  const restore = useMutation({
    mutationFn: () => restoreSwaps(words.join(' '), accountId ?? ''),
    onSuccess: () => {
      haptics.success()
      toast.success(t('swap.restore.done'))
      refreshPayments()
      router.dismissTo('/bridge')
    },
    onSettled: () => confirmRef.current?.dismiss()
  })

  function handleRestore() {
    if (hasSwapped) confirmRef.current?.present()
    else restore.mutate()
  }

  return (
    <MScreen
      title={t('swap.restore.title')}
      footer={
        <MButton
          text={t('swap.restore.action')}
          disabled={words.length !== PHRASE_WORDS || !accountId}
          loading={restore.isPending}
          onPress={handleRestore}
        />
      }
    >
      <MText color="muted">{t('swap.restore.description')}</MText>
      <MTextInput
        label={t('swap.restore.words', {
          count: words.length,
          total: PHRASE_WORDS
        })}
        value={text}
        onChangeText={(value) => {
          setText(value)
          restore.reset()
        }}
        multiline
        autoFocus
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        spellCheck={false}
        // No suggestions, so the keyboard does not learn the words
        keyboardType="visible-password"
        invalid={restore.isError}
        hint={restore.isError ? t(getSwapErrorKey(restore.error)) : undefined}
      />
      <MNotice icon="info" text={t('swap.restore.notice')} />
      <MConfirmSheet
        ref={confirmRef}
        title={t('swap.restore.replaceQuestion')}
        description={t('swap.restore.replaceDescription')}
        confirm={t('swap.restore.replace')}
        loading={restore.isPending}
        onConfirm={() => restore.mutate()}
      />
    </MScreen>
  )
}

export default function RestoreSwaps() {
  const t = useT()
  const active = useSwapsStore(getActiveSwap)

  return (
    <SwapGate asScreen>
      {active ? (
        <MScreen title={t('swap.restore.title')}>
          <MEmptyState
            icon="hourglass"
            title={t('swap.oneAtATime')}
            description={t('swap.oneAtATimeDescription')}
          />
        </MScreen>
      ) : (
        <RestoreForm />
      )}
    </SwapGate>
  )
}
