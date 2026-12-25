import { useReactQueryDevTools } from '@dev-plugins/react-query'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import * as SystemUI from 'expo-system-ui'
import { StyleSheet, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Toaster } from 'sonner-native'

import { persistOptions, queryClient } from '@/api/queryClient'
import { connectQueryEvents } from '@/api/queryEvents'
import MIcon from '@/components/MIcon'
import MLight from '@/components/MLight'
import MPrivacyOverlay from '@/components/MPrivacyOverlay'
import MSplash from '@/components/splash/MSplash'
import SwapServices from '@/components/SwapServices'
import useAppLock, { lockOnStart } from '@/hooks/useAppLock'
import { isSignedIn } from '@/machines/session'
import { useAuthStore } from '@/store/auth'
import { useSheetsStore } from '@/store/sheets'
import { useSplashStore } from '@/store/splash'
import { Colors, headerHeight, radius, Typography } from '@/styles'

export { default as ErrorBoundary } from '@/components/MErrorBoundary'

// The animated splash takes over once it is drawn (see `MSplash`)
SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 0, fade: false })
SystemUI.setBackgroundColorAsync(Colors.dark).catch(() => {})
connectQueryEvents()
lockOnStart()

/**
 * Each status of the session has its own screens (see `machines/session.ts`).
 * The others do not exist for the router, so no link can open them.
 */
export default function RootLayout() {
  useReactQueryDevTools(queryClient)
  const { top } = useSafeAreaInsets()
  const covered = useAppLock()
  const status = useAuthStore((state) => state.status)
  const splashGone = useSplashStore((state) => state.gone)
  const finishSplash = useSplashStore((state) => state.finish)
  const hasSheet = useSheetsStore((state) => state.open > 0)

  return (
    <GestureHandlerRootView style={styles.root}>
      <KeyboardProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={persistOptions}
        >
          <SwapServices />
          <BottomSheetModalProvider>
            <StatusBar style="light" />
            {/* A sheet is all there is for a screen reader until it closes */}
            <View
              accessibilityElementsHidden={hasSheet}
              importantForAccessibility={
                hasSheet ? 'no-hide-descendants' : 'auto'
              }
              style={styles.root}
            >
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: styles.content,
                  animation: 'fade'
                }}
              >
                <Stack.Protected guard={status === 'signedIn'}>
                  <Stack.Screen name="(session)" />
                </Stack.Protected>
                <Stack.Protected guard={status === 'locked'}>
                  <Stack.Screen name="unlock" />
                </Stack.Protected>
                <Stack.Protected guard={status === 'onboarding'}>
                  <Stack.Screen name="intro" />
                </Stack.Protected>
                <Stack.Protected guard={!isSignedIn(status)}>
                  <Stack.Screen name="signin" />
                  <Stack.Screen name="signup" />
                </Stack.Protected>
              </Stack>
            </View>
          </BottomSheetModalProvider>
        </PersistQueryClientProvider>
        <MLight />
        <Toaster
          theme="dark"
          position="top-center"
          // On top of the header they would take the taps of its buttons
          offset={top + headerHeight}
          toastOptions={{
            style: styles.toast,
            titleStyle: styles.toastTitle,
            descriptionStyle: styles.toastDescription,
            actionButtonStyle: styles.toastAction,
            actionButtonTextStyle: styles.toastActionText
          }}
          icons={{
            success: <MIcon name="check" color={Colors.bitcoin} />,
            error: <MIcon name="triangleAlert" color={Colors.danger} />,
            info: <MIcon name="info" color={Colors.bitcoin} />
          }}
        />
        {covered && <MPrivacyOverlay />}
        {!splashGone && <MSplash onGone={finishSplash} />}
      </KeyboardProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.dark
  },
  content: {
    backgroundColor: Colors.dark
  },
  toast: {
    borderRadius: radius.md,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.borderStrong
  },
  toastTitle: {
    color: Colors.white,
    fontFamily: Typography.medium
  },
  toastDescription: {
    color: Colors.muted,
    fontFamily: Typography.regular
  },
  toastAction: {
    backgroundColor: Colors.bitcoin,
    borderRadius: radius.full,
    borderWidth: 0
  },
  toastActionText: {
    color: Colors.onBitcoin,
    fontFamily: Typography.semibold
  }
})
