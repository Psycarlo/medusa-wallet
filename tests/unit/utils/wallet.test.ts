import { createWallet } from '@/tests/helpers/fixtures'
import {
  estimateFeeReserve,
  findWallet,
  getAccountId,
  getMaxSendable,
  getTotalBalance,
  getWalletColor,
  isDefaultWallet
} from '@/utils/wallet'

const first = createWallet({ id: 'first', balance: 1000.5 })
const second = createWallet({ id: 'second', balance: 2000, color: 'vine' })
const wallets = [first, second]

describe('wallet utils', () => {
  it('should know the default wallet', () => {
    expect(isDefaultWallet('first', wallets)).toBe(true)
    expect(isDefaultWallet('second', wallets)).toBe(false)
    expect(isDefaultWallet('first', [])).toBe(false)
  })

  it('should find a wallet, or the default one', () => {
    expect(findWallet(wallets, 'second')).toBe(second)
    expect(findWallet(wallets, 'deleted')).toBe(first)
    expect(findWallet(wallets)).toBe(first)
    expect(findWallet([], 'first')).toBeUndefined()
  })

  it('should add the balances', () => {
    expect(getTotalBalance(wallets)).toBe(3000.5)
    expect(getTotalBalance([])).toBe(0)
  })

  it('should tell accounts of different servers apart', () => {
    const user = { id: 'user' } as Parameters<typeof getAccountId>[0]
    expect(getAccountId(user, 'https://wallet.medusa.bz/')).toBe(
      'wallet.medusa.bz/user'
    )
  })

  it('should prefer the color of the server', () => {
    const colors = { first: 'twitch', second: 'twitch' }
    expect(getWalletColor(second, colors).id).toBe('vine')
    expect(getWalletColor(first, colors).id).toBe('twitch')
    expect(getWalletColor(first, {}).id).toBe('bitcoin')
    expect(getWalletColor(first, { first: 'removed' }).id).toBe('bitcoin')
  })

  it('should keep back enough for the fees', () => {
    expect(estimateFeeReserve(1)).toBe(2)
    expect(estimateFeeReserve(1001)).toBe(11)
  })

  it.each([0, 1, 2, 3, 100, 101, 1010, 12_345.678, 1_000_000, 21e14])(
    'should send as much as possible of %d sats',
    (balance) => {
      const max = getMaxSendable(balance)
      const total = max > 0 ? max + estimateFeeReserve(max) : 0
      expect(total).toBeLessThanOrEqual(balance)
      expect(max + 1 + estimateFeeReserve(max + 1)).toBeGreaterThan(balance)
    }
  )
})
