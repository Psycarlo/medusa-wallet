import { useNavigation } from 'expo-router'
import { useEffect, useEffectEvent } from 'react'
import { BackHandler } from 'react-native'

/**
 * What the back button of Android does in this screen, instead of leaving it.
 * The last component that asks for it gets it: a sheet before its screen.
 */
function useBackButton(onBack: (() => void) | undefined) {
  const navigation = useNavigation()
  const enabled = !!onBack

  const handleBack = useEffectEvent(() => {
    // A screen below the visible one keeps listening
    if (!onBack || !navigation.isFocused()) return false
    onBack()
    return true
  })

  useEffect(() => {
    if (!enabled) return
    const subscription = BackHandler.addEventListener('hardwareBackPress', () =>
      handleBack()
    )
    return () => subscription.remove()
  }, [enabled])
}

export default useBackButton
