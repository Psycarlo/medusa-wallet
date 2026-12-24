import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { PIN_KEY, PIN_RETRIES } from '@/config/auth'
import {
  type LegacySessionFlags,
  migrateLegacySession,
  type SessionStatus,
  sessionTransition
} from '@/machines/session'
import { mmkvStorage } from '@/storage/mmkv'
import { deleteSecret, getSecret, setSecret } from '@/storage/secure'

type AuthState = {
  /** See `machines/session.ts` for the allowed transitions */
  status: SessionStatus
  accessToken: string
  pinRetries: number
}

type AuthActions = {
  signIn: (accessToken: string) => void
  signOut: () => void
  lock: () => void
  unlock: () => void
  setPin: (pin: string) => void
  removePin: () => Promise<void>
  validatePin: (pin: string) => boolean
  decrementPinRetries: () => void
  resetPinRetries: () => void
}

/**
 * - v0 stored the session as `firstTime`, `loggedOut` and `authTriggered`
 * - v1 also had `username` and `email`, now asked to the server
 */
function migrateAuthState(persistedState: unknown, version: number): AuthState {
  const state = (persistedState ?? {}) as Partial<AuthState> &
    LegacySessionFlags

  return {
    status:
      version < 1 || !state.status ? migrateLegacySession(state) : state.status,
    accessToken: state.accessToken ?? '',
    pinRetries: state.pinRetries ?? PIN_RETRIES
  }
}

const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      status: 'onboarding',
      accessToken: '',
      pinRetries: PIN_RETRIES,
      signIn: (accessToken) => {
        set({
          status: sessionTransition(get().status, 'SIGN_IN'),
          accessToken
        })
      },
      signOut: () => {
        set({
          status: sessionTransition(get().status, 'SIGN_OUT'),
          accessToken: '',
          pinRetries: PIN_RETRIES
        })
      },
      lock: () => {
        set({ status: sessionTransition(get().status, 'LOCK') })
      },
      unlock: () => {
        set({
          status: sessionTransition(get().status, 'UNLOCK'),
          pinRetries: PIN_RETRIES
        })
      },
      setPin: (pin) => setSecret(PIN_KEY, pin),
      removePin: () => deleteSecret(PIN_KEY),
      validatePin: (pin) => !!pin && pin === getSecret(PIN_KEY),
      decrementPinRetries: () => {
        set({ pinRetries: get().pinRetries - 1 })
      },
      resetPinRetries: () => {
        set({ pinRetries: PIN_RETRIES })
      }
    }),
    {
      name: 'medusa-auth',
      storage: createJSONStorage(() => mmkvStorage),
      version: 2,
      migrate: migrateAuthState,
      partialize: ({ status, accessToken, pinRetries }) => ({
        status,
        accessToken,
        pinRetries
      })
    }
  )
)

export { useAuthStore }
