import { createFormatter, formatTimer, shorten } from '@/utils/format'

const en = createFormatter('en')
const pt = createFormatter('pt')

/** Spaces between the hour and AM, or thousands, are not always the same one */
function normalize(text: string) {
  return text.replaceAll(/[\u00a0\u202f]/g, ' ')
}

describe('format utils', () => {
  describe('createFormatter', () => {
    it('should follow the language of the app', () => {
      expect(en.number(1_234_567)).toBe('1,234,567')
      expect(en.number(0.795, 2)).toBe('0.80')
      expect(normalize(pt.number(1_234_567))).toBe('1 234 567')
      expect(pt.number(0.795, 2)).toBe('0,80')
    })

    it('should not show more sats than there are', () => {
      expect(en.sats(1999.999)).toBe('1,999')
      expect(en.btc(100_000.9)).toBe('0.001')
    })

    it('should only show the decimals that matter', () => {
      expect(en.btc(1)).toBe('0.00000001')
      expect(en.btc(100_000_000)).toBe('1')
      expect(en.btc(0)).toBe('0')
      expect(en.percentage(4.1)).toBe('+4.1%')
      expect(en.percentage(-50)).toBe('-50%')
      expect(en.percentage(0)).toBe('0%')
    })

    it('should write dates in each language', () => {
      const date = 1_231_006_505_000
      expect(en.date(date)).toBe('Jan 3, 2009')
      expect(normalize(en.time(date))).toBe('6:15 PM')
      expect(normalize(en.dateTime(date))).toBe('Jan 3, 2009, 6:15 PM')
      expect(pt.date(date)).toContain('2009')
      expect(pt.time(date)).toBe('18:15')
    })
  })

  describe('shorten', () => {
    it('should keep the start and the end', () => {
      expect(shorten('1111111111111111111114oLvT2')).toBe('11111111...114oLvT2')
      expect(shorten('0123456789', 2)).toBe('01...89')
    })

    it('should not make a text longer', () => {
      expect(shorten('hi@medusa.bz')).toBe('hi@medusa.bz')
      expect(shorten('0123456', 2)).toBe('0123456')
    })
  })

  it('should format timers', () => {
    expect(formatTimer(0)).toBe('0:00')
    expect(formatTimer(65)).toBe('1:05')
    expect(formatTimer(3725)).toBe('1:02:05')
    expect(formatTimer(24 * 3600 - 1)).toBe('23:59:59')
    expect(formatTimer(49 * 3600)).toBe('2d 1h')
  })
})
