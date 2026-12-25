import { createSwap, type Swap } from '@/machines/swap'
import { mmkvStorage } from '@/storage/mmkv'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'

function create(id: string, changes: Partial<Swap> = {}): Swap {
  return {
    ...createSwap({
      id,
      accountId: 'account',
      walletId: 'wallet',
      source: 'wallet',
      target: { type: 'address', address: 'bc1q' },
      sats: 100_000,
      maxFeeRate: 0.01,
      createdAt: 0,
      heldBefore: 0
    }),
    ...changes
  }
}

function getIds() {
  return useSwapsStore.getState().swaps.map(({ id }) => id)
}

describe('swaps store', () => {
  const { saveSwap, setWallet } = useSwapsStore.getState()

  beforeEach(() => useSwapsStore.setState({ swaps: [], wallet: null }))

  it('should know which swap is running', () => {
    expect(getActiveSwap(useSwapsStore.getState())).toBeNull()

    saveSwap(create('a'))
    expect(getActiveSwap(useSwapsStore.getState())?.id).toBe('a')

    saveSwap(create('a', { stage: 'done' }))
    expect(getActiveSwap(useSwapsStore.getState())).toBeNull()
    expect(getIds()).toEqual(['a'])
  })

  it('should keep a number of finished swaps, never losing the new one', () => {
    for (let index = 0; index < 105; index++)
      saveSwap(create(`swap-${index}`, { stage: 'cancelled' }))
    saveSwap(create('last'))

    expect(getIds()).toHaveLength(100)
    expect(getActiveSwap(useSwapsStore.getState())?.id).toBe('last')
  })

  it('should be there after the app was killed', async () => {
    const swap = create('a', { stage: 'paying' })
    saveSwap(swap)
    setWallet({ ownerId: 'account', backedUp: true })
    const saved = mmkvStorage.getItem('medusa-swaps') as string

    useSwapsStore.setState({ swaps: [], wallet: null })
    mmkvStorage.setItem('medusa-swaps', saved)
    await useSwapsStore.persist.rehydrate()

    expect(useSwapsStore.getState()).toMatchObject({
      swaps: [swap],
      wallet: { ownerId: 'account', backedUp: true }
    })
  })
})
