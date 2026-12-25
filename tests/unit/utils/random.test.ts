import { ADJECTIVES, MAX_NUMBER, NAMES } from '@/config/address'
import { generateRandomAddress } from '@/utils/random'

function mockRandom(value: number) {
  jest.spyOn(Math, 'random').mockReturnValue(value)
}

describe('generateRandomAddress', () => {
  afterEach(() => jest.restoreAllMocks())

  it('should use every word and number', () => {
    mockRandom(0)
    expect(generateRandomAddress()).toBe(`${ADJECTIVES[0]}${NAMES[0]}1`)
    mockRandom(0.999999)
    expect(generateRandomAddress()).toBe(
      `${ADJECTIVES.at(-1)}${NAMES.at(-1)}${MAX_NUMBER}`
    )
  })

  it('should only have words that fit in an address', () => {
    const wrong = [...ADJECTIVES, ...NAMES].filter(
      (word) => !/^[a-z]+$/.test(word)
    )
    expect(wrong).toEqual([])
  })
})
