import { useReducer } from 'react'

import type { NumPadKey } from '@/components/MNumPad'
import type { SupportedBitcoinUnits } from '@/config/bitcoin'
import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'
import { useSettingsStore } from '@/store/settings'

import useRate from './query/useRate'

const BTC_DECIMALS = 8
const FIAT_DECIMALS = 2
/** More digits than there are sats */
const MAX_DIGITS = 16

type AmountMode = 'bitcoin' | 'fiat'

type AmountState = {
  /** What is being typed. The other one is calculated from `sats` */
  mode: AmountMode
  text: string
  sats: number
}

type AmountAction =
  | { type: 'key'; key: NumPadKey; rate: number; unit: SupportedBitcoinUnits }
  | { type: 'setSats'; sats: number; rate: number; unit: SupportedBitcoinUnits }
  | { type: 'toggleMode'; rate: number; unit: SupportedBitcoinUnits }

/** `text` always has a dot for decimals: it is a value, not a format */
function toText(
  sats: number,
  mode: AmountMode,
  rate: number,
  unit: SupportedBitcoinUnits
) {
  if (sats === 0) return '0'
  if (mode === 'fiat')
    return rate > 0 ? (sats / rate).toFixed(FIAT_DECIMALS) : '0'
  if (unit === 'sats') return String(Math.floor(sats))
  return (sats / SATOSHIS_IN_BITCOIN)
    .toFixed(BTC_DECIMALS)
    .replace(/\.?0+$/, '')
}

function toSats(
  text: string,
  mode: AmountMode,
  rate: number,
  unit: SupportedBitcoinUnits
) {
  const value = Number(text)
  if (!Number.isFinite(value)) return 0
  if (mode === 'fiat') return rate > 0 ? Math.ceil(value * rate) : 0
  return unit === 'btc'
    ? Math.round(value * SATOSHIS_IN_BITCOIN)
    : Math.floor(value)
}

function getMaxDecimals(mode: AmountMode, unit: SupportedBitcoinUnits) {
  if (mode === 'fiat') return FIAT_DECIMALS
  return unit === 'btc' ? BTC_DECIMALS : 0
}

function appendKey(text: string, key: NumPadKey, maxDecimals: number) {
  if (key === 'DEL') return text.length > 1 ? text.slice(0, -1) : '0'
  if (key === 'DECIMAL')
    return maxDecimals === 0 || text.includes('.') ? text : `${text}.`
  if (typeof key !== 'number' || text.length >= MAX_DIGITS) return text

  const [, decimals] = text.split('.')
  if (decimals !== undefined && decimals.length >= maxDecimals) return text
  return text === '0' ? String(key) : `${text}${key}`
}

function amountReducer(state: AmountState, action: AmountAction): AmountState {
  const { rate, unit } = action

  switch (action.type) {
    case 'key': {
      const { mode } = state
      const text = appendKey(state.text, action.key, getMaxDecimals(mode, unit))
      return { mode, text, sats: toSats(text, mode, rate, unit) }
    }
    case 'setSats':
      return {
        ...state,
        text: toText(action.sats, state.mode, rate, unit),
        sats: action.sats
      }
    case 'toggleMode': {
      const mode = state.mode === 'fiat' ? 'bitcoin' : 'fiat'
      // `sats` stays: converting back and forth would lose some
      return { ...state, mode, text: toText(state.sats, mode, rate, unit) }
    }
  }
}

/** Amount typed with the number pad, in the unit of the user or in fiat */
function useAmountInput(initialSats = 0) {
  const rate = useRate()
  const unit = useSettingsStore((state) => state.bitcoinUnit)

  const [state, dispatch] = useReducer(amountReducer, {
    mode: 'bitcoin',
    text: toText(initialSats, 'bitcoin', rate, unit),
    sats: initialSats
  })

  return {
    ...state,
    allowsDecimals: getMaxDecimals(state.mode, unit) > 0,
    handleKeyPress: (key: NumPadKey) =>
      dispatch({ type: 'key', key, rate, unit }),
    setSats: (sats: number) => dispatch({ type: 'setSats', sats, rate, unit }),
    toggleMode: () => dispatch({ type: 'toggleMode', rate, unit })
  }
}

export type { AmountState }
export { amountReducer, appendKey }
export default useAmountInput
