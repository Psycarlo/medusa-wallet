import { redirectSystemPath } from '@/app/+native-intent'
import { useLinkStore } from '@/store/link'
import { INVOICE } from '@/tests/helpers/fixtures'

describe('links from other apps', () => {
  beforeEach(() => useLinkStore.getState().clear())

  it.each([
    `lightning:${INVOICE.bolt11}`,
    `LIGHTNING:${INVOICE.bolt11.toUpperCase()}`,
    'lnurlp://medusa.bz/lnurlp/1'
  ])('should keep a payment until it can be seen: %s', (path) => {
    expect(redirectSystemPath({ path, initial: true })).toBe('/')
    expect(useLinkStore.getState().destination).toBe(path)
    // The screen that is open stays there
    expect(redirectSystemPath({ path, initial: false })).toBeNull()
  })

  it('should leave the other links alone', () => {
    const path = 'medusa://settings'
    expect(redirectSystemPath({ path, initial: true })).toBe(path)
    expect(useLinkStore.getState().destination).toBeNull()
  })
})
