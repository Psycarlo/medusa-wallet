import { reloadAppAsync } from 'expo'
import type { ErrorBoundaryProps } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import useT from '@/hooks/useT'
import { Colors, screenPadding } from '@/styles'

import MEmptyState from './MEmptyState'

/**
 * Instead of a white screen. Never shows the message of the error, which can
 * have an invoice or a key in it.
 */
export default function MErrorBoundary({ error }: ErrorBoundaryProps) {
  const t = useT()

  useEffect(() => {
    // It can happen before the animated splash takes over
    SplashScreen.hide()
    if (__DEV__) console.error(error)
  }, [error])

  return (
    <View style={styles.screen}>
      <MEmptyState
        icon="bug"
        title={t('crashTitle')}
        description={t('crashDescription')}
        action={{ text: t('restart'), onPress: () => reloadAppAsync() }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'center',
    padding: screenPadding,
    backgroundColor: Colors.dark
  }
})
