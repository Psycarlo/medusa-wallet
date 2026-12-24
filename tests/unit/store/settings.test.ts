import { changeLocale, t } from '@/locales'
import { mmkvStorage } from '@/storage/mmkv'
import { useSettingsStore } from '@/store/settings'

const KEY = 'medusa-settings'
const initialState = useSettingsStore.getState()

function readSaved() {
  return JSON.parse(mmkvStorage.getItem(KEY) as string) as {
    version: number
    state: object
  }
}

/** Opens the app with what another version saved */
async function update(version: number, state: object) {
  mmkvStorage.setItem(KEY, JSON.stringify({ version, state }))
  await useSettingsStore.persist.rehydrate()
  return useSettingsStore.getState()
}

const v0 = {
  language: 'pt',
  bitcoinUnit: 'btc',
  fiatCurrency: 'eur',
  lnbitsUrl: 'https://example.com',
  displayLowValuePercentage: true
}

describe('settings store', () => {
  beforeEach(() => {
    useSettingsStore.setState(initialState, true)
    mmkvStorage.removeItem(KEY)
    changeLocale('en')
  })

  it('should follow the app lock machine', () => {
    const { updateAppLock } = useSettingsStore.getState()
    expect(useSettingsStore.getState().appLock).toBe('none')

    updateAppLock('BIOMETRIC_ENABLED')
    expect(useSettingsStore.getState().appLock).toBe('none')

    updateAppLock('PIN_SET')
    expect(useSettingsStore.getState().appLock).toBe('pinAndBiometric')
  })

  it('should change the language of the texts outside React', () => {
    expect(t('wallet')).toBe('Wallet')
    useSettingsStore.getState().setLanguage('pt')
    expect(t('wallet')).toBe('Carteira')
  })

  describe('updates', () => {
    it.each([
      [{ pinEnabled: true, biometricEnabled: true }, 'pinAndBiometric'],
      [{ pinEnabled: true, biometricEnabled: false }, 'pin'],
      [{ pinEnabled: false, biometricEnabled: true }, 'none']
    ])('should keep everything of v0, with %j', async (flags, appLock) => {
      const state = await update(0, { ...v0, ...flags })

      const expected = {
        ...v0,
        appLock,
        hideAmounts: false,
        balanceReminder: null
      }
      expect(state).toMatchObject(expected)
      expect(readSaved()).toEqual({ version: 2, state: expected })
    })

    it('should keep everything of v1', async () => {
      const state = await update(1, { ...v0, appLock: 'pin' })
      expect(state).toMatchObject({
        ...v0,
        appLock: 'pin',
        hideAmounts: false,
        balanceReminder: null
      })
    })
  })
})
