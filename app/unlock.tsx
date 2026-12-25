import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import type { MSheetRef } from '@/components/MBottomSheet'
import MConfirmSheet from '@/components/MConfirmSheet'
import MPinCheck from '@/components/MPinCheck'
import useAppActive from '@/hooks/useAppActive'
import useT from '@/hooks/useT'
import { useAuthStore } from '@/store/auth'
import { useSplashStore } from '@/store/splash'
import { Colors } from '@/styles'
import { endSession } from '@/utils/session'

/** Order: splash, this screen, then the prompt of the system on top of it */
export default function Unlock() {
  const t = useT()
  const { top, bottom } = useSafeAreaInsets()
  const active = useAppActive()
  const splashGone = useSplashStore((state) => state.gone)
  const unlock = useAuthStore((state) => state.unlock)
  const forgotRef = useRef<MSheetRef>(null)

  return (
    <View style={[styles.screen, { paddingTop: top, paddingBottom: bottom }]}>
      <MPinCheck
        onAccepted={unlock}
        asksBiometric={splashGone && active}
        onForgot={() => forgotRef.current?.present()}
      />
      <MConfirmSheet
        ref={forgotRef}
        title={t('forgotPin')}
        description={t('forgotPinDescription')}
        confirm={t('signOut')}
        onConfirm={() => {
          forgotRef.current?.dismiss()
          endSession()
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark
  }
})
