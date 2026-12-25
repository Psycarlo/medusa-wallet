import { Stack } from 'expo-router'
import { StyleSheet } from 'react-native'

import SessionServices from '@/components/SessionServices'
import { Colors } from '@/styles'

/** Links open on top of the tabs, so there is always a way back */
export const unstable_settings = { anchor: '(tabs)' }

/** Everything in this folder needs an unlocked session (see the root layout) */
export default function SessionLayout() {
  return (
    <>
      <SessionServices />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: styles.content,
          // Changed on Android by `plugins/withScreenTransitions.js`
          animation: 'ios_from_right'
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan" options={{ animation: 'fade' }} />
        <Stack.Screen
          name="send"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen name="pay" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen
          name="receive"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wallet/new"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="swap/new"
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="swap/[id]"
          options={{ animation: 'slide_from_bottom' }}
        />
      </Stack>
    </>
  )
}

const styles = StyleSheet.create({
  content: {
    backgroundColor: Colors.dark
  }
})
