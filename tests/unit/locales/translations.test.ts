import { readFileSync } from 'node:fs'

import { getTranslator } from '@/locales'
import en from '@/locales/en.json'
import pt from '@/locales/pt.json'

/** `{ swap: { title: 'Swap' } }` -> `{ 'swap.title': 'Swap' }` */
function flatten(texts: object, prefix = ''): Record<string, string> {
  return Object.fromEntries(
    Object.entries(texts).flatMap(([key, value]) =>
      typeof value === 'string'
        ? [[prefix + key, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`))
    )
  )
}

function getPlaceholders(text: string) {
  return [...text.matchAll(/%\{(\w+)\}/g)].map(([, name]) => name).sort()
}

const english = flatten(en)
const portuguese = flatten(pt)

describe('translations', () => {
  it('should have every text in both languages', () => {
    expect(Object.keys(portuguese).sort()).toEqual(Object.keys(english).sort())
    const empty = Object.entries({ ...english, ...portuguese }).filter(
      ([, text]) => !text.trim()
    )
    expect(empty).toEqual([])
  })

  it.each([
    ['en', en],
    ['pt', pt]
  ])('should not have a key twice in %s', (language, texts) => {
    // The second one would win without a word
    const file = readFileSync(`locales/${language}.json`, 'utf8')
    const keys = file.match(/^\s*"[^"]+":/gm) ?? []
    const count = (value: object): number =>
      Object.values(value).reduce(
        (total, child) =>
          total + 1 + (typeof child === 'object' ? count(child) : 0),
        0
      )
    expect(keys).toHaveLength(count(texts))
  })

  it('should use the same values in both languages', () => {
    const different = Object.keys(english).filter(
      (key) =>
        // "1 wallet" does not need the number
        !key.endsWith('.one') &&
        String(getPlaceholders(english[key])) !==
          String(getPlaceholders(portuguese[key]))
    )
    expect(different).toEqual([])
  })

  it('should follow the language it is asked for', () => {
    expect(getTranslator('en')('settings')).toBe(english.settings)
    expect(getTranslator('pt')('settings')).toBe(portuguese.settings)
  })
})
