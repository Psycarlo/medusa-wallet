import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { toast } from 'sonner-native'

import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MNotice from '@/components/MNotice'
import MPressable from '@/components/MPressable'
import MText from '@/components/MText'
import MTextSheet from '@/components/MTextSheet'
import useChangeServer from '@/hooks/mutation/useChangeServer'
import useT from '@/hooks/useT'
import { useSettingsStore } from '@/store/settings'
import { space } from '@/styles'
import { getHost } from '@/utils/url'

import MHero from './MHero'
import MScreen from './MScreen'
import MStack from './MStack'

type MAuthScreenProps = {
  title: [string, string]
  description: string
  submit: {
    text: string
    disabled: boolean
    loading: boolean
    onPress: () => void
  }
  /** Way to the other screen: to sign in, or to sign up */
  other: { question: string; text: string; onPress: () => void }
  /** What went wrong, when no input has the fault */
  problem?: string
  onServerChange: () => void
  /** The inputs */
  children: React.ReactNode
}

/** Sign in and sign up */
export default function MAuthScreen({
  title,
  description,
  submit,
  other,
  problem,
  onServerChange,
  children
}: MAuthScreenProps) {
  const t = useT()
  const isTyping = useKeyboardState(({ isVisible }) => isVisible)
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)
  const serverSheetRef = useRef<MSheetRef>(null)
  const changeServer = useChangeServer()

  function handleServer(url: string) {
    changeServer.mutate(url, {
      onSuccess: (changed) => {
        serverSheetRef.current?.dismiss()
        if (!changed) return
        onServerChange()
        toast.success(t('serverChanged'))
      },
      onError: () => toast.error(t('errors.lnbitsServer'))
    })
  }

  return (
    <MScreen
      leave="none"
      footer={
        <MStack gap="xs">
          <MButton {...submit} />
          {/* Small phones need its place for the inputs */}
          {!isTyping && (
            <MButton
              variant="ghost"
              icon="server"
              text={getHost(lnbitsUrl)}
              onPress={() => serverSheetRef.current?.present()}
            />
          )}
        </MStack>
      }
    >
      <View style={styles.content}>
        <MHero title={title} description={description} />
        <MStack gap="md">
          {children}
          {problem && (
            <MNotice icon="triangleAlert" tone="danger" text={problem} />
          )}
        </MStack>
        <MPressable
          accessibilityLabel={`${other.question} ${other.text}`}
          onPress={other.onPress}
          style={styles.other}
        >
          <MText color="muted" center>
            {other.question}{' '}
            <MText color="bitcoin" weight="semibold">
              {other.text}
            </MText>
          </MText>
        </MPressable>
      </View>
      <MTextSheet
        ref={serverSheetRef}
        title={t('lnbitsServer')}
        description={t('lnbitsServerDescription')}
        value={lnbitsUrl}
        validate={(url) => (url.trim() ? undefined : t('errors.required'))}
        loading={changeServer.isPending}
        keyboardType="url"
        autoCapitalize="none"
        onSave={handleServer}
      />
    </MScreen>
  )
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: space.xl
  },
  other: {
    paddingVertical: space.sm
  }
})
