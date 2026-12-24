import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { SupportedBitcoinUnits } from '@/config/bitcoin'
import type { SupportedFiatCurrencies } from '@/config/fiat'
import type { SupportedLanguages } from '@/config/language'
import { LNBITS_DEFAULT_URL } from '@/config/lnbits'
import { changeLocale, getDeviceCurrency, getDeviceLanguage } from '@/locales'
import {
  type AppLockEvent,
  type AppLockMethod,
  appLockTransition,
  type LegacyAppLockFlags,
  migrateLegacyAppLock
} from '@/machines/appLock'
import { mmkvStorage } from '@/storage/mmkv'

type SettingsState = {
  language: SupportedLanguages
  bitcoinUnit: SupportedBitcoinUnits
  fiatCurrency: SupportedFiatCurrencies
  /** See `machines/appLock.ts` for the allowed transitions */
  appLock: AppLockMethod
  lnbitsUrl: string
  displayLowValuePercentage: boolean
  /** Dots instead of amounts, for when somebody is looking */
  hideAmounts: boolean
  /** Sats above which Home suggests a swap, `null` to never do it */
  balanceReminder: number | null
}

type SettingsActions = {
  setLanguage: (language: SettingsState['language']) => void
  setBitcoinUnit: (bitcoinUnit: SettingsState['bitcoinUnit']) => void
  setFiatCurrency: (fiatCurrency: SettingsState['fiatCurrency']) => void
  updateAppLock: (event: AppLockEvent) => void
  setLnbitsUrl: (lnbitsUrl: SettingsState['lnbitsUrl']) => void
  toggleLowValuePercentage: () => void
  toggleHideAmounts: () => void
  setBalanceReminder: (
    balanceReminder: SettingsState['balanceReminder']
  ) => void
}

/**
 * - v0 stored the app lock method as `pinEnabled` and `biometricEnabled`
 * - v1 did not have `hideAmounts` and `balanceReminder`
 */
function migrateSettingsState(persistedState: unknown, version: number) {
  const { pinEnabled, biometricEnabled, ...state } = (persistedState ??
    {}) as Partial<SettingsState> & LegacyAppLockFlags

  return {
    hideAmounts: false,
    balanceReminder: null,
    ...state,
    ...(version < 1 && {
      appLock: migrateLegacyAppLock({ pinEnabled, biometricEnabled })
    })
  } as SettingsState
}

const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    (set, get) => ({
      language: getDeviceLanguage(),
      bitcoinUnit: 'sats',
      fiatCurrency: getDeviceCurrency(),
      appLock: 'none',
      lnbitsUrl: LNBITS_DEFAULT_URL,
      displayLowValuePercentage: false,
      hideAmounts: false,
      balanceReminder: null,
      setLanguage: (language) => {
        changeLocale(language)
        set({ language })
      },
      setBitcoinUnit: (bitcoinUnit) => {
        set({ bitcoinUnit })
      },
      setFiatCurrency: (fiatCurrency) => {
        set({ fiatCurrency })
      },
      updateAppLock: (event) => {
        set({ appLock: appLockTransition(get().appLock, event) })
      },
      setLnbitsUrl: (lnbitsUrl) => {
        set({ lnbitsUrl })
      },
      toggleLowValuePercentage: () => {
        set({ displayLowValuePercentage: !get().displayLowValuePercentage })
      },
      toggleHideAmounts: () => {
        set({ hideAmounts: !get().hideAmounts })
      },
      setBalanceReminder: (balanceReminder) => {
        set({ balanceReminder })
      }
    }),
    {
      name: 'medusa-settings',
      storage: createJSONStorage(() => mmkvStorage),
      version: 2,
      migrate: migrateSettingsState
    }
  )
)

// Texts outside React follow the saved language from the first one
changeLocale(useSettingsStore.getState().language)

export { useSettingsStore }
