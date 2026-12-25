import type { SupportedLanguages } from '@/config/language'
import { useSettingsStore } from '@/store/settings'
import { createFormatter, type Formatter } from '@/utils/format'

const formatters: Record<SupportedLanguages, Formatter> = {
  en: createFormatter('en'),
  pt: createFormatter('pt')
}

/** Numbers and dates in the language of the app */
function useFormat() {
  return formatters[useSettingsStore((state) => state.language)]
}

export default useFormat
