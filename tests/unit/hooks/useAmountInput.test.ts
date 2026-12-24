import type { NumPadKey } from '@/components/MNumPad'
import {
  amountReducer,
  type AmountState,
  appendKey
} from '@/hooks/useAmountInput'

/** Sats per unit of fiat */
const rate = 1000
const empty: AmountState = { mode: 'bitcoin', text: '0', sats: 0 }

function type(
  keys: NumPadKey[],
  state: AmountState = empty,
  unit: 'sats' | 'btc' = 'sats'
) {
  return keys.reduce(
    (current, key) => amountReducer(current, { type: 'key', key, rate, unit }),
    state
  )
}

describe('appendKey', () => {
  it('should replace the leading zero', () => {
    expect(appendKey('0', 5, 0)).toBe('5')
    expect(appendKey('0', 0, 0)).toBe('0')
    expect(appendKey('5', 0, 0)).toBe('50')
  })

  it('should delete digits down to zero', () => {
    expect(appendKey('12', 'DEL', 0)).toBe('1')
    expect(appendKey('1', 'DEL', 0)).toBe('0')
    expect(appendKey('0', 'DEL', 0)).toBe('0')
  })

  it('should only allow decimals when there are', () => {
    expect(appendKey('1', 'DECIMAL', 0)).toBe('1')
    expect(appendKey('0', 'DECIMAL', 2)).toBe('0.')
    expect(appendKey('1.', 'DECIMAL', 2)).toBe('1.')
  })

  it('should limit the digits', () => {
    expect(appendKey('1.2', 3, 2)).toBe('1.23')
    expect(appendKey('1.23', 4, 2)).toBe('1.23')
    expect(appendKey('0.00000001', 1, 8)).toBe('0.00000001')
    expect(appendKey('1234567890123456', 7, 0)).toBe('1234567890123456')
  })
})

describe('amountReducer', () => {
  it('should type sats', () => {
    expect(type([1, 2, 0, 0])).toEqual({
      mode: 'bitcoin',
      text: '1200',
      sats: 1200
    })
  })

  it('should type bitcoin', () => {
    expect(type([0, 'DECIMAL', 0, 0, 1], empty, 'btc')).toMatchObject({
      text: '0.001',
      sats: 100_000
    })
    expect(type([1, 'DECIMAL'], empty, 'btc').sats).toBe(100_000_000)
  })

  it('should type fiat', () => {
    const fiat = amountReducer(empty, {
      type: 'toggleMode',
      rate,
      unit: 'sats'
    })
    expect(type([2, 'DECIMAL', 5], fiat)).toEqual({
      mode: 'fiat',
      text: '2.5',
      sats: 2500
    })
  })

  it('should keep the sats when changing between units', () => {
    const toggle = { type: 'toggleMode', rate, unit: 'sats' } as const
    const sats = type([1, 2, 3, 4])
    const fiat = amountReducer(sats, toggle)
    expect(fiat).toEqual({ mode: 'fiat', text: '1.23', sats: 1234 })
    expect(amountReducer(fiat, toggle)).toEqual(sats)
  })

  it.each([
    [1, '0.00000001'],
    [100_000, '0.001'],
    [1_000_000_000, '10'],
    [0, '0']
  ])('should write %i sats in bitcoin as %s', (sats, text) => {
    const state = amountReducer(empty, {
      type: 'setSats',
      sats,
      rate,
      unit: 'btc'
    })
    expect(state).toEqual({ mode: 'bitcoin', text, sats })
  })

  it('should not invent an amount without a price', () => {
    const fiat = { ...empty, mode: 'fiat' as const }
    expect(
      amountReducer(fiat, { type: 'key', key: 5, rate: 0, unit: 'sats' })
    ).toEqual({ mode: 'fiat', text: '5', sats: 0 })
    expect(
      amountReducer(type([5]), { type: 'toggleMode', rate: 0, unit: 'sats' })
        .text
    ).toBe('0')
  })
})
