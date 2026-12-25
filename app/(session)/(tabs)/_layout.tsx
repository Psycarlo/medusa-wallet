import { LinearGradient } from 'expo-linear-gradient'
import { Tabs } from 'expo-router/js-tabs'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import MTabBar from '@/components/MTabBar'
import { Colors, space } from '@/styles'

export default function TabsLayout() {
  const { top } = useSafeAreaInsets()

  return (
    <View style={styles.container}>
      <Tabs
        tabBar={(props) => <MTabBar {...props} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: styles.scene,
          animation: 'fade'
        }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="bridge" />
        <Tabs.Screen name="settings" />
      </Tabs>
      {/* Keeps the clock and the battery readable while the content scrolls */}
      <LinearGradient
        colors={[Colors.dark, Colors.darkClear]}
        locations={[0.6, 1]}
        pointerEvents="none"
        style={[styles.shade, { height: top + space.md }]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  scene: {
    backgroundColor: Colors.dark
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0
  }
})
