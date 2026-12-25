import * as Haptics from 'expo-haptics'
import { Platform } from 'react-native'

import haptics from '@/utils/haptics'

jest.mock('expo-haptics', () => ({
  AndroidHaptics: jest.requireActual('expo-haptics').AndroidHaptics,
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  performAndroidHapticsAsync: jest.fn(),
  selectionAsync: jest.fn()
}))

const {
  AndroidHaptics,
  impactAsync,
  notificationAsync,
  performAndroidHapticsAsync,
  selectionAsync
} = jest.mocked(Haptics)

/** Everything pending has run */
function settle() {
  return new Promise((resolve) => setImmediate(resolve))
}

describe('haptics', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    for (const play of [
      impactAsync,
      notificationAsync,
      performAndroidHapticsAsync,
      selectionAsync
    ])
      play.mockResolvedValue()
  })

  it('should use the effects of the phone on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    haptics.tap()
    haptics.select()
    haptics.success()
    haptics.error()
    await settle()

    expect(performAndroidHapticsAsync.mock.calls).toEqual([
      [AndroidHaptics.Virtual_Key],
      [AndroidHaptics.Context_Click],
      [AndroidHaptics.Confirm],
      [AndroidHaptics.Reject]
    ])
    expect(notificationAsync).not.toHaveBeenCalled()
  })

  it('should vibrate on versions of Android without the effect', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    performAndroidHapticsAsync.mockRejectedValue(new Error('not supported'))
    haptics.success()
    haptics.error()
    await settle()

    expect(notificationAsync.mock.calls).toEqual([['success'], ['error']])
  })

  it('should use the ones of iOS there', () => {
    jest.replaceProperty(Platform, 'OS', 'ios')
    haptics.tap()
    haptics.select()

    expect(impactAsync).toHaveBeenCalledWith('light')
    expect(selectionAsync).toHaveBeenCalled()
    expect(performAndroidHapticsAsync).not.toHaveBeenCalled()
  })

  it('should not care about phones that can not vibrate', async () => {
    jest.replaceProperty(Platform, 'OS', 'android')
    performAndroidHapticsAsync.mockRejectedValue(new Error('no motor'))
    impactAsync.mockRejectedValue(new Error('no motor'))

    expect(() => haptics.tap()).not.toThrow()
    // A rejection that nobody handles would fail the test
    await settle()
  })
})
