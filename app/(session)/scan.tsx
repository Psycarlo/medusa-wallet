import {
  type BarcodeScanningResult,
  CameraView,
  useCameraPermissions
} from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Linking, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import MButton from '@/components/MButton'
import MCameraOverlay from '@/components/MCameraOverlay'
import MEmptyState from '@/components/MEmptyState'
import MIconButton from '@/components/MIconButton'
import MText from '@/components/MText'
import useAppActive from '@/hooks/useAppActive'
import useOpenDestination from '@/hooks/useOpenDestination'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import { Colors, headerHeight, screenPadding, space } from '@/styles'
import haptics from '@/utils/haptics'
import toast from '@/utils/toast'

/** Time to move the camera away from a code that can't be paid */
const PAUSE_AFTER_PROBLEM = 2500

export default function Scan() {
  const t = useT()
  const router = useRouter()
  const focused = useIsFocused()
  const { top, bottom } = useSafeAreaInsets()
  const { walletId, source } = useLocalSearchParams<{
    walletId?: string
    source?: 'phone'
  }>()
  const { openInput } = useOpenDestination({
    walletId,
    source,
    replace: true
  })

  const active = useAppActive()
  const [permission, requestPermission, readPermission] = useCameraPermissions()
  const [torch, setTorch] = useState(false)
  // The camera reads the same code many times in a second
  const busy = useRef(false)

  // It may have changed in the settings of the phone
  useEffect(() => {
    if (active) readPermission()
  }, [active, readPermission])

  async function handleInput(input: string) {
    if (busy.current) return
    busy.current = true

    const problem = await openInput(input)
    if (!problem) return haptics.success()

    toast.error(t(problem), { id: 'scan' })
    setTimeout(() => {
      busy.current = false
    }, PAUSE_AFTER_PROBLEM)
  }

  async function handlePaste() {
    const text = await Clipboard.getStringAsync()
    if (text.trim()) handleInput(text)
    else toast.error(t('clipboardEmpty'), { id: 'scan' })
  }

  /** The system only asks once or twice, then it is up to its settings */
  function handlePermission() {
    if (permission?.canAskAgain) requestPermission()
    else Linking.openSettings()
  }

  return (
    <View style={styles.screen}>
      {permission?.granted && (
        <>
          <CameraView
            active={focused}
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }: BarcodeScanningResult) =>
              handleInput(data)
            }
            style={StyleSheet.absoluteFill}
          />
          <MCameraOverlay />
        </>
      )}
      <MRow justify="space-between" style={[styles.header, { marginTop: top }]}>
        <MIconButton
          icon="close"
          label={t('close')}
          variant="surface"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/')
          }
        />
        {permission?.granted && (
          <MIconButton
            icon="flashlight"
            label={torch ? t('torchOff') : t('torchOn')}
            variant="surface"
            color={torch ? Colors.bitcoin : Colors.white}
            onPress={() => {
              haptics.select()
              setTorch(!torch)
            }}
          />
        )}
      </MRow>
      <View style={styles.middle}>
        {permission && !permission.granted && (
          <MEmptyState
            icon="scan"
            title={t('cameraTitle')}
            description={t('cameraDescription')}
            action={{
              text: permission.canAskAgain
                ? t('allowCamera')
                : t('openSettings'),
              onPress: handlePermission
            }}
          />
        )}
      </View>
      <View style={[styles.footer, { paddingBottom: bottom + space.lg }]}>
        {permission?.granted && (
          <MText center weight="medium">
            {t('scanHint')}
          </MText>
        )}
        <MButton
          text={t('paste')}
          icon="copy"
          variant="secondary"
          onPress={handlePaste}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.dark
  },
  header: {
    height: headerHeight,
    paddingHorizontal: screenPadding
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: screenPadding
  },
  footer: {
    gap: space.md,
    paddingHorizontal: screenPadding
  }
})
