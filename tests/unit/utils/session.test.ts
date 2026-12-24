import { queryClient } from '@/api/queryClient'
import { PIN_KEY, PIN_RETRIES } from '@/config/auth'
import { getSecret, setSecret } from '@/storage/secure'
import { useAuthStore } from '@/store/auth'
import { useContactsStore } from '@/store/contacts'
import { useSettingsStore } from '@/store/settings'
import { verifyPin } from '@/utils/pin'
import { endSession } from '@/utils/session'

jest.mock('sonner-native', () => ({ toast: { error: jest.fn() } }))

const PIN = '1234'
const SWAP_PHRASE = 'swap_phrase'

function startSession() {
  useAuthStore.setState({ status: 'onboarding' })
  useAuthStore.getState().signIn('token')
  useAuthStore.getState().setPin(PIN)
  useSettingsStore.getState().updateAppLock('PIN_SET')
  queryClient.setQueryData(['wallets'], ['wallet'])
}

describe('session', () => {
  beforeEach(startSession)

  it('should forget everything of the account', async () => {
    const contacts = useContactsStore.getState()
    setSecret(SWAP_PHRASE, 'phrase')
    await endSession()

    expect(useAuthStore.getState()).toMatchObject({
      status: 'signedOut',
      accessToken: ''
    })
    expect(getSecret(PIN_KEY)).toBeNull()
    expect(useSettingsStore.getState().appLock).toBe('none')
    expect(queryClient.getQueryCache().getAll()).toEqual([])
    // Swaps can still hold sats
    expect(getSecret(SWAP_PHRASE)).toBe('phrase')
    expect(useContactsStore.getState()).toBe(contacts)
  })

  it('should have few attempts to guess the PIN', () => {
    expect(verifyPin('0000')).toBe(false)
    expect(useAuthStore.getState().pinRetries).toBe(PIN_RETRIES - 1)
    expect(verifyPin(PIN)).toBe(true)
    expect(useAuthStore.getState().pinRetries).toBe(PIN_RETRIES)

    for (let i = 1; i < PIN_RETRIES; i++) verifyPin('0000')
    expect(useAuthStore.getState().status).toBe('signedIn')
    verifyPin('0000')
    expect(useAuthStore.getState().status).toBe('signedOut')
  })

  it('should not accept an empty PIN when there is none', async () => {
    await endSession()
    expect(useAuthStore.getState().validatePin('')).toBe(false)
  })
})
