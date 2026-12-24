import { getPaylinkAddress, getPriceTimestamp } from '@/utils/medusa'

describe('medusa utils', () => {
  it('should share a price between payments that are close', () => {
    const start = 1_736_446_140
    expect(getPriceTimestamp(start * 1000)).toBe(start)
    expect(getPriceTimestamp((start + 179) * 1000 + 999)).toBe(start)
    expect(getPriceTimestamp((start + 180) * 1000)).toBe(start + 180)
  })

  describe('getPaylinkAddress', () => {
    it('should use the medusa domain for the default server', () => {
      expect(getPaylinkAddress('satoshi', 'https://wallet.medusa.bz')).toBe(
        'satoshi@medusa.bz'
      )
      expect(getPaylinkAddress('satoshi', 'https://wallet.medusa.bz/')).toBe(
        'satoshi@medusa.bz'
      )
    })

    it('should use the host of any other server', () => {
      expect(getPaylinkAddress('satoshi', 'https://lnbits.example.com/')).toBe(
        'satoshi@lnbits.example.com'
      )
    })
  })
})
