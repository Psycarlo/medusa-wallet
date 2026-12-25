import {
  AndroidHaptics,
  impactAsync,
  ImpactFeedbackStyle,
  notificationAsync,
  NotificationFeedbackType,
  performAndroidHapticsAsync,
  selectionAsync
} from 'expo-haptics'
import { Platform } from 'react-native'

// Not every phone can vibrate, and it never matters
function ignore() {}

/**
 * Android has effects made for the motor of each phone, which also follow its
 * settings. The other ones are a plain vibration there, that feels like a
 * buzz: only for old versions without the effect.
 */
function play(effect: AndroidHaptics, other: () => Promise<void>) {
  const played =
    Platform.OS === 'android'
      ? performAndroidHapticsAsync(effect).catch(other)
      : other()
  played.catch(ignore)
}

const haptics = {
  /** Keys and buttons */
  tap: () =>
    play(AndroidHaptics.Virtual_Key, () =>
      impactAsync(ImpactFeedbackStyle.Light)
    ),
  /** Moving between options, switches, copying */
  select: () => play(AndroidHaptics.Context_Click, selectionAsync),
  success: () =>
    play(AndroidHaptics.Confirm, () =>
      notificationAsync(NotificationFeedbackType.Success)
    ),
  error: () =>
    play(AndroidHaptics.Reject, () =>
      notificationAsync(NotificationFeedbackType.Error)
    )
}

export default haptics
