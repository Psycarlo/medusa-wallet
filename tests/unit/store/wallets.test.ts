import { mmkvStorage } from '@/storage/mmkv'
import { useWalletsStore } from '@/store/wallets'

const KEY = 'medusa-wallets'

describe('wallets store', () => {
  it('should only keep the colors of v0', async () => {
    mmkvStorage.setItem(
      KEY,
      JSON.stringify({
        version: 0,
        state: {
          wallets: [{ id: 'a', adminkey: 'secret' }],
          lnAddress: 'satoshi@medusa.bz',
          walletColors: { a: { id: 'orange', colors: ['#000', '#fff'] } }
        }
      })
    )
    await useWalletsStore.persist.rehydrate()

    expect(useWalletsStore.getState().walletColors).toEqual({ a: 'orange' })
    // The keys of the wallets were in there
    expect(mmkvStorage.getItem(KEY)).not.toContain('secret')
  })

  it('should open without any color in v0', async () => {
    mmkvStorage.setItem(KEY, JSON.stringify({ version: 0, state: {} }))
    await useWalletsStore.persist.rehydrate()
    expect(useWalletsStore.getState().walletColors).toEqual({})
  })
})
