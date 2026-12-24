import { getLocales } from 'expo-localization'
import { I18n, type TranslateOptions } from 'i18n-js'

import {
  SUPPORTED_FIAT_CURRENCIES,
  type SupportedFiatCurrencies
} from '@/config/fiat'
import type { SupportedLanguages } from '@/config/language'

import en from './en.json'
import pt from './pt.json'

const translations = { en, pt }

type Plural = { one: string; other: string }
type KeysOf<T> = {
  [Key in keyof T & string]: T[Key] extends string | Plural
    ? Key
    : `${Key}.${KeysOf<T[Key]>}`
}[keyof T & string]

/** Every text of the app, so a wrong key does not compile */
type TranslationKey = KeysOf<typeof en>
type Translate = (key: TranslationKey, options?: TranslateOptions) => string

const i18n = new I18n(translations)
i18n.defaultLocale = 'en'
i18n.enableFallback = true

/** First language of the device that the app speaks */
function getDeviceLanguage(): SupportedLanguages {
  const language = getLocales().find(
    ({ languageCode }) => languageCode && languageCode in translations
  )?.languageCode
  return (language as SupportedLanguages | undefined) ?? 'en'
}

/** Currency of the region of the device, when the app has its price */
function getDeviceCurrency(): SupportedFiatCurrencies {
  const code = getLocales()[0]?.currencyCode?.toLowerCase()
  return SUPPORTED_FIAT_CURRENCIES.find((id) => id === code) ?? 'usd'
}

function changeLocale(language: SupportedLanguages) {
  i18n.locale = language
}

/**
 * Text in the current language, for code outside React. Components use the
 * `useT` hook, which renders them again when the language changes.
 */
const t: Translate = (key, options) => i18n.t(key, options)

function getTranslator(language: SupportedLanguages): Translate {
  return (key, options) => i18n.t(key, { ...options, locale: language })
}

export type { Translate, TranslationKey }
export { changeLocale, getDeviceCurrency, getDeviceLanguage, getTranslator, t }
