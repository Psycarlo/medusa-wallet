export type SupportedLanguages = 'en' | 'pt'

type LanguageDetails = {
  /** In the language itself, so it can be found by who speaks it */
  name: string
  emoji: string
  /** Format of numbers and dates */
  locale: string
}

export const languageDictionary: Record<SupportedLanguages, LanguageDetails> = {
  en: { name: 'English', emoji: '🇬🇧🇺🇸', locale: 'en-US' },
  pt: { name: 'Português', emoji: '🇵🇹🇧🇷', locale: 'pt-PT' }
}
