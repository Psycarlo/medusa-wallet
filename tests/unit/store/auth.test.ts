import { PIN_RETRIES } from '@/config/auth'
import { mmkvStorage } from '@/storage/mmkv'
import { useAuthStore } from '@/store/auth'
import { getItem } from '@/tests/helpers/secureStore'

const KEY = 'medusa-auth'
const initialState = useAuthStore.getState()

function readSaved() {
  return JSON.parse(mmkvStorage.getItem(KEY) as string) as unknown
}

/** Opens the app with what another version saved */
async function update(version: number, state: object) {
  mmkvStorage.setItem(KEY, JSON.stringify({ version, state }))
  await useAuthStore.persist.rehydrate()
  return useAuthStore.getState()
}

describe('auth store', () => {
  beforeEach(() => {
    useAuthStore.setState(initialState, true)
    mmkvStorage.removeItem(KEY)
  })

  describe('session', () => {
    it('should start onboarding', () => {
      expect(useAuthStore.getState().status).toBe('onboarding')
    })

    it('should lock and unlock, giving the pin attempts back', () => {
      const { signIn, lock, unlock, decrementPinRetries } =
        useAuthStore.getState()

      signIn('token')
      lock()
      expect(useAuthStore.getState().status).toBe('locked')

      decrementPinRetries()
      expect(useAuthStore.getState().pinRetries).toBe(PIN_RETRIES - 1)

      unlock()
      expect(useAuthStore.getState()).toMatchObject({
        status: 'signedIn',
        accessToken: 'token',
        pinRetries: PIN_RETRIES
      })
    })

    it('should not lock without a session', () => {
      useAuthStore.getState().lock()
      expect(useAuthStore.getState().status).toBe('onboarding')
    })

    it('should forget the token when signing out', () => {
      const { signIn, lock, decrementPinRetries, signOut } =
        useAuthStore.getState()

      signIn('token')
      lock()
      decrementPinRetries()
      signOut()

      expect(useAuthStore.getState()).toMatchObject({
        status: 'signedOut',
        accessToken: '',
        pinRetries: PIN_RETRIES
      })
    })
  })

  describe('pin', () => {
    it('should only be in the secure storage', async () => {
      const { signIn, setPin, validatePin, removePin } = useAuthStore.getState()
      setPin('4821')
      signIn('token')

      expect(getItem('1_medusa_pin')).toBe('4821')
      expect(JSON.stringify(readSaved())).not.toContain('4821')

      expect(validatePin('4821')).toBe(true)
      expect(validatePin('1234')).toBe(false)

      await removePin()
      expect(validatePin('4821')).toBe(false)
      expect(validatePin('')).toBe(false)
    })
  })

  describe('updates', () => {
    it('should keep the session of v0', async () => {
      const state = await update(0, {
        firstTime: false,
        loggedOut: false,
        username: 'satoshi',
        email: 'a@b.c',
        password: '',
        accessToken: 'token',
        newPin: '1234',
        pinRetries: 3,
        authTriggered: true
      })

      expect(state).toMatchObject({ status: 'locked', accessToken: 'token' })
      // Nothing else stays: neither old flags nor personal data
      expect(readSaved()).toEqual({
        version: 2,
        state: { status: 'locked', accessToken: 'token', pinRetries: 3 }
      })
    })

    it('should keep the session of v1', async () => {
      await update(1, {
        status: 'signedIn',
        username: 'satoshi',
        email: 'a@b.c',
        accessToken: 'token',
        pinRetries: 5
      })
      expect(readSaved()).toEqual({
        version: 2,
        state: { status: 'signedIn', accessToken: 'token', pinRetries: 5 }
      })
    })

    it('should send who signed out to sign in, not to the intro', async () => {
      const state = await update(0, { firstTime: false, loggedOut: true })
      expect(state.status).toBe('signedOut')
    })

    it('should start again with something it does not understand', async () => {
      const state = await update(1, {})
      expect(state).toMatchObject({
        status: 'onboarding',
        accessToken: '',
        pinRetries: PIN_RETRIES
      })
    })
  })
})
