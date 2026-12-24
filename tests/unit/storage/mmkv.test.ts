import * as mmkv from '@/tests/helpers/mmkv'
import * as secureStore from '@/tests/helpers/secureStore'

const KEY = '1_medusa_storage_key'
const STORAGE = 'medusa.encrypted'
/** Of v0.3.0 and before, in plain text */
const LEGACY = 'mmkv.medusa'

const mockClearCookies = jest.fn()
jest.mock('react-native/Libraries/Network/RCTNetworking', () => ({
  default: { clearCookies: () => mockClearCookies() }
}))

/** Loads the module again, as opening the app does */
function openApp() {
  jest.resetModules()
  return require('@/storage/mmkv') as typeof import('@/storage/mmkv')
}

describe('encrypted storage', () => {
  beforeEach(async () => {
    mmkv.resetMMKV()
    await secureStore.deleteItemAsync(KEY)
  })

  it('should keep its key out of the storage', () => {
    openApp().mmkvStorage.setItem('medusa-auth', 'token')

    const key = secureStore.getItem(KEY)
    expect(key).toMatch(/^[\da-f]{32}$/)
    expect(JSON.stringify(mmkv.readMMKV(STORAGE))).not.toContain(key)
  })

  it('should open with the same key the next time', () => {
    openApp().mmkvStorage.setItem('medusa-auth', 'token')
    const key = secureStore.getItem(KEY)

    expect(openApp().mmkvStorage.getItem('medusa-auth')).toBe('token')
    expect(secureStore.getItem(KEY)).toBe(key)
  })

  it('should start again when the key was lost', async () => {
    openApp().mmkvStorage.setItem('medusa-auth', 'token')
    await secureStore.deleteItemAsync(KEY)

    const { mmkvStorage } = openApp()
    expect(mmkvStorage.getItem('medusa-auth')).toBeNull()
    mmkvStorage.setItem('medusa-auth', 'other')
    expect(openApp().mmkvStorage.getItem('medusa-auth')).toBe('other')
  })

  describe('update from v0.3.0', () => {
    it('should move everything and leave nothing in plain text', () => {
      const legacy = mmkv.createMMKV({ id: LEGACY })
      legacy.set('medusa-auth', 'token')
      legacy.set('lastBackgroundTimestamp', 5)

      const app = openApp()
      // One of them had the access token
      expect(mockClearCookies).toHaveBeenCalledTimes(1)
      expect(app.mmkvStorage.getItem('medusa-auth')).toBe('token')
      expect(app.getLastBackgroundTimestamp()).toBe(5)
      expect(mmkv.existsMMKV(LEGACY)).toBe(false)
    })

    it('should not go back to old data when it was interrupted', () => {
      mmkv.createMMKV({ id: LEGACY }).set('medusa-auth', 'old')
      openApp().mmkvStorage.setItem('medusa-auth', 'new')

      // The phone was turned off before the old one was deleted
      mmkv.createMMKV({ id: LEGACY }).set('medusa-auth', 'old')

      expect(openApp().mmkvStorage.getItem('medusa-auth')).toBe('new')
      expect(mmkv.existsMMKV(LEGACY)).toBe(false)
    })
  })
})
