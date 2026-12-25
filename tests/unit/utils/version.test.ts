import { isGreaterVersion } from '@/utils/version'

describe('isGreaterVersion', () => {
  it.each([
    ['2.1.0', '1.0.0', true],
    ['1.0.0', '1.0.0', false],
    ['1.0.0', '2.1.2', false],
    ['1.0.1', '0.2.0', true],
    ['1.0.2', '1.2.1', false],
    // As text it would be the other way around
    ['1.10.0', '1.9.0', true],
    ['1.0', '1.0.0', false],
    ['1.0.0.1', '1.0.0', true]
  ])('%s > %s is %s', (a, b, isGreater) => {
    expect(isGreaterVersion(a, b)).toBe(isGreater)
  })
})
