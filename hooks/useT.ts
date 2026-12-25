import type { SupportedLanguages } from '@/config/language'
import { getTranslator, type Translate } from '@/locales'
import { useSettingsStore } from '@/store/settings'

const translators: Record<SupportedLanguages, Translate> = {
  en: getTranslator('en'),
  pt: getTranslator('pt')
}

/**
 * Texts for components. Returns another function for each language: React
 * Compiler keeps what does not change, so texts from a fixed function would
 * stay in the old language.
 */
function useT() {
  return translators[useSettingsStore((state) => state.language)]
}

export default useT
