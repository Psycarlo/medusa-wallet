import { fiatCurrencyDictionary } from '@/config/fiat'
import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'
import { useSettingsStore } from '@/store/settings'

import useRate from './query/useRate'
import useFormat from './useFormat'

/** In place of every balance and payment while they are hidden */
const HIDDEN_AMOUNT = '••••••'

/** Amounts as text, in the units and the language of the user */
function useAmounts() {
  const rate = useRate()
  const format = useFormat()
  const bitcoinUnit = useSettingsStore((state) => state.bitcoinUnit)
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)
  const { symbol, decimals = 2 } =
    fiatCurrencyDictionary[useSettingsStore((state) => state.fiatCurrency)]

  function bitcoin(sats: number) {
    return bitcoinUnit === 'btc' ? format.btc(sats) : format.sats(sats)
  }

  function unit(sats: number) {
    if (bitcoinUnit === 'btc') return 'BTC'
    return Math.floor(sats) === 1 ? 'sat' : 'sats'
  }

  function withUnit(sats: number) {
    return `${bitcoin(sats)} ${unit(sats)}`
  }

  function fiatValue(value: number) {
    return `${symbol}${format.number(value, decimals)}`
  }

  return {
    /** Sats per unit of fiat, 0 while it is unknown */
    rate,
    fiatSymbol: symbol,
    bitcoin,
    unit,
    withUnit,
    /** What the user has, which can be hidden */
    balance: (sats: number) => (hideAmounts ? HIDDEN_AMOUNT : withUnit(sats)),
    /** `null` while the rate is unknown */
    fiat: (sats: number) => (rate > 0 ? fiatValue(sats / rate) : null),
    /** With the price of one bitcoin at some moment */
    fiatAt: (sats: number, price: number) =>
      fiatValue((sats / SATOSHIS_IN_BITCOIN) * price)
  }
}

export { HIDDEN_AMOUNT }
export default useAmounts
