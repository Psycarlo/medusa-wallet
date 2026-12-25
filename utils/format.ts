import { languageDictionary, type SupportedLanguages } from '@/config/language'
import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'

import { getDecimalPlaces } from './number'

type DateValue = Date | number

/**
 * Numbers and dates of a language. They follow the app and not the phone: a
 * phone in German with the app in English shows 1,000.50 everywhere.
 */
function createFormatter(language: SupportedLanguages) {
  const { locale } = languageDictionary[language]

  // Creating formatters is slow on Android, so each one is created once
  const numberFormats = new Map<number, Intl.NumberFormat>()
  const dateFormats = new Map<string, Intl.DateTimeFormat>()

  function number(value: number, decimals = 0) {
    let format = numberFormats.get(decimals)
    if (!format) {
      format = new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      })
      numberFormats.set(decimals, format)
    }
    return format.format(value)
  }

  function formatDate(
    key: string,
    options: Intl.DateTimeFormatOptions,
    value: DateValue
  ) {
    let format = dateFormats.get(key)
    if (!format) {
      format = new Intl.DateTimeFormat(locale, options)
      dateFormats.set(key, format)
    }
    return format.format(value)
  }

  return {
    number,
    /** Balances hold fractions of a sat, because fees are paid in millisats */
    sats: (sats: number) => number(Math.floor(sats)),
    /** Only the decimals that matter: 0.0005 instead of 0.00050000 */
    btc: (sats: number) => {
      const btc = Math.floor(sats) / SATOSHIS_IN_BITCOIN
      return number(btc, getDecimalPlaces(btc))
    },
    percentage: (value: number) =>
      `${value > 0 ? '+' : ''}${number(value, getDecimalPlaces(value))}%`,
    time: (value: DateValue) =>
      formatDate('time', { hour: 'numeric', minute: '2-digit' }, value),
    date: (value: DateValue) =>
      formatDate(
        'date',
        { day: 'numeric', month: 'short', year: 'numeric' },
        value
      ),
    dateTime: (value: DateValue) =>
      formatDate(
        'dateTime',
        {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit'
        },
        value
      )
  }
}

type Formatter = ReturnType<typeof createFormatter>

/** Start and end of an address, invoice or hash */
function shorten(value: string, length = 8) {
  if (value.length <= length * 2 + 3) return value
  return `${value.slice(0, length)}...${value.slice(-length)}`
}

/** `176400` -> `2d 1h`, `3725` -> `1:02:05`, `65` -> `1:05` */
function formatTimer(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`

  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = String(seconds % 60).padStart(2, '0')

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}`
    : `${minutes}:${rest}`
}

export type { Formatter }
export { createFormatter, formatTimer, shorten }
