import {
  impactAsync,
  ImpactFeedbackStyle,
  notificationAsync,
  NotificationFeedbackType,
  selectionAsync
} from 'expo-haptics'

// Not every phone can vibrate, and it never matters
function ignore() {}

const haptics = {
  /** Keys and buttons */
  tap: () => {
    impactAsync(ImpactFeedbackStyle.Light).catch(ignore)
  },
  /** Moving between options */
  select: () => {
    selectionAsync().catch(ignore)
  },
  success: () => {
    notificationAsync(NotificationFeedbackType.Success).catch(ignore)
  },
  error: () => {
    notificationAsync(NotificationFeedbackType.Error).catch(ignore)
  }
}

export default haptics
