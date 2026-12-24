import * as secureStore from '@/tests/helpers/secureStore'

const KEY = '1_swap_phrase'
const OLD_KEY = '1_swap_phrase_old'
const OLD = 'old phrase'
const NEW = 'new phrase'

/** The folder of the swap wallet on the disk, and the server */
const mockPhone = {
  /** Phrase that made the wallet of the folder, `null` without one */
  folder: null as string | null,
  /** There is a mark in the folder, because its first scan did not end */
  mark: false,
  scans: 0,
  canScan: true,
  /** Wallets of the folder that are open: two would break it */
  open: 0,
  offchain: 0n,
  onchain: 0n,
  online: true,
  opened: 0
}

jest.mock('expo-file-system', () => ({
  Paths: { document: 'documents' },
  Directory: class {
    uri = 'documents/swaps/mainnet'
    create() {}
    delete() {
      if (mockPhone.open > 0) throw new Error('the wallet is open')
      mockPhone.folder = null
      mockPhone.mark = false
    }
  },
  File: class {
    get exists() {
      return mockPhone.mark
    }
    create() {
      mockPhone.mark = true
    }
    delete() {
      mockPhone.mark = false
    }
  }
}))

jest.mock('@/swaps/bark', () => {
  const wallet = {
    sync: () => Promise.resolve(),
    balance: () =>
      Promise.resolve({ spendableSats: mockPhone.offchain, pendingSats: 0n })
  }
  const onchain = {
    sync: () => Promise.resolve(),
    balance: () => Promise.resolve({ totalSats: mockPhone.onchain })
  }

  return {
    closeBark: async () => {
      await Promise.resolve()
      mockPhone.open--
    },
    createPhrase: () => 'created phrase',
    createSwapWallet: (open: () => Promise<unknown>) => ({ sync: open }),
    hasBark: () => mockPhone.folder !== null,
    isValidPhrase: (phrase: string) => phrase.endsWith('phrase'),
    openBark: (phrase: string) => {
      if (!mockPhone.online) return Promise.reject(new Error('offline'))
      if (mockPhone.folder !== null && mockPhone.folder !== phrase)
        return Promise.reject(new Error('mnemonic does not match'))
      if (mockPhone.open > 0) return Promise.reject(new Error('open already'))
      mockPhone.folder = phrase
      mockPhone.opened++
      mockPhone.open++
      return Promise.resolve({ wallet, onchain })
    },
    scanBark: () => {
      mockPhone.scans++
      return mockPhone.canScan
        ? Promise.resolve()
        : Promise.reject(new Error('no scan'))
    }
  }
})

function openApp() {
  mockPhone.open = 0
  jest.resetModules()
  return require('@/swaps/wallet') as typeof import('@/swaps/wallet')
}

const isFree = () => {}
const isBusy = () => {
  throw new Error('There is a swap already')
}

function openWithWallet() {
  secureStore.setItem(KEY, OLD)
  mockPhone.folder = OLD
  return openApp()
}

describe('swap wallet', () => {
  beforeEach(async () => {
    await secureStore.deleteItemAsync(KEY)
    await secureStore.deleteItemAsync(OLD_KEY)
    Object.assign(mockPhone, {
      folder: null,
      mark: false,
      scans: 0,
      canScan: true,
      offchain: 0n,
      onchain: 0n,
      online: true,
      opened: 0
    })
  })

  describe('phrase', () => {
    it('should be created with the first swap, and only then', async () => {
      const { hasSwapWallet, getPhrase, swapWallet } = openApp()
      expect(hasSwapWallet()).toBe(false)

      await Promise.all([swapWallet.sync(), swapWallet.sync()])
      expect(getPhrase()).toBe('created phrase')
      expect(mockPhone.opened).toBe(1)

      const next = openApp()
      await next.swapWallet.sync()
      expect(next.getPhrase()).toBe('created phrase')
    })

    it('should be the same after failing to open', async () => {
      const { getPhrase, swapWallet } = openApp()
      mockPhone.online = false
      await expect(swapWallet.sync()).rejects.toThrow('offline')

      mockPhone.online = true
      await swapWallet.sync()
      expect(mockPhone.folder).toBe(getPhrase())
    })

    it('should never be replaced while there is a wallet', async () => {
      mockPhone.folder = OLD
      const { getPhrase, swapWallet } = openApp()
      await expect(swapWallet.sync()).rejects.toMatchObject({
        code: 'phraseMissing'
      })
      expect(getPhrase()).toBeNull()
      expect(mockPhone.folder).toBe(OLD)
    })
  })

  describe('first scan', () => {
    it('should look for old deposits once', async () => {
      await openApp().swapWallet.sync()
      expect(mockPhone.scans).toBe(1)
      await openApp().swapWallet.sync()
      expect(mockPhone.scans).toBe(1)
    })

    it('should be repeated until it ends well', async () => {
      mockPhone.canScan = false
      const { swapWallet } = openApp()
      await expect(swapWallet.sync()).rejects.toThrow('no scan')
      // Not left open, or the folder could not be opened again
      await expect(swapWallet.sync()).rejects.toThrow('no scan')

      mockPhone.canScan = true
      await openApp().swapWallet.sync()
      expect(mockPhone.scans).toBe(3)
      expect(mockPhone.mark).toBe(false)
    })
  })

  describe('restore', () => {
    it('should open the wallet of the phrase', async () => {
      const { restoreSwapWallet, getPhrase } = openApp()
      await restoreSwapWallet(NEW, isFree)
      expect(getPhrase()).toBe(NEW)
      expect(mockPhone.folder).toBe(NEW)
    })

    it('should refuse words that are not a phrase', async () => {
      const { restoreSwapWallet, getPhrase } = openWithWallet()
      await expect(
        restoreSwapWallet('twelve words', isFree)
      ).rejects.toMatchObject({
        code: 'phraseInvalid'
      })
      expect(getPhrase()).toBe(OLD)
    })

    it.each(['offchain', 'onchain'] as const)(
      'should not lose the sats that are there: %s',
      async (place) => {
        const { restoreSwapWallet, getPhrase } = openWithWallet()
        mockPhone[place] = 1n
        await expect(restoreSwapWallet(NEW, isFree)).rejects.toMatchObject({
          code: 'notEmpty'
        })
        expect(getPhrase()).toBe(OLD)
        expect(mockPhone.folder).toBe(OLD)
      }
    )

    it('should not replace a wallet when nobody knows if it is empty', async () => {
      const { restoreSwapWallet, getPhrase } = openWithWallet()
      mockPhone.online = false
      await expect(restoreSwapWallet(NEW, isFree)).rejects.toThrow('offline')
      expect(getPhrase()).toBe(OLD)
      expect(mockPhone.folder).toBe(OLD)
    })

    it('should replace an empty wallet', async () => {
      const { restoreSwapWallet, getPhrase } = openWithWallet()
      await restoreSwapWallet(NEW, isFree)
      expect(getPhrase()).toBe(NEW)
      expect(mockPhone.folder).toBe(NEW)
    })

    it('should keep the phrases that were replaced', async () => {
      const { restoreSwapWallet, getOldPhrases } = openWithWallet()
      expect(getOldPhrases()).toEqual([])
      await restoreSwapWallet(NEW, isFree)
      expect(getOldPhrases()).toEqual([OLD])
      await restoreSwapWallet(OLD, isFree)
      expect(openApp().getOldPhrases()).toEqual([NEW, OLD])
    })

    it('should not replace a wallet that a swap started to use', async () => {
      const { restoreSwapWallet, getPhrase, swapWallet } = openWithWallet()
      await expect(restoreSwapWallet(NEW, isBusy)).rejects.toThrow('swap')
      expect(getPhrase()).toBe(OLD)
      expect(mockPhone.folder).toBe(OLD)
      await swapWallet.sync()
      expect(mockPhone.opened).toBe(1)
    })

    it('should give the new wallet to what asks for it meanwhile', async () => {
      const { restoreSwapWallet, getPhrase, swapWallet } = openWithWallet()
      const isOver = { value: false }
      const restored = restoreSwapWallet(NEW, isFree).finally(() => {
        isOver.value = true
      })
      while (!isOver.value)
        // oxlint-disable-next-line no-await-in-loop
        await Promise.race([swapWallet.sync(), Promise.resolve()])
      await restored

      expect(getPhrase()).toBe(NEW)
      expect(mockPhone).toMatchObject({ folder: NEW, open: 1, opened: 2 })
    })

    it('should have a phrase that opens the folder after losing the connection', async () => {
      const { restoreSwapWallet, getPhrase, swapWallet } = openWithWallet()
      const goOffline = () => {
        mockPhone.online = false
      }
      await expect(restoreSwapWallet(NEW, goOffline)).rejects.toThrow('offline')

      mockPhone.online = true
      await swapWallet.sync()
      expect(getPhrase()).toBe(NEW)
      expect(mockPhone.folder).toBe(NEW)
    })

    it('should keep everything when it is the same phrase', async () => {
      const { restoreSwapWallet } = openWithWallet()
      mockPhone.offchain = 5n
      await restoreSwapWallet(OLD, isFree)
      expect(mockPhone.folder).toBe(OLD)
    })

    it('should give a phrase back to the wallet that lost it', async () => {
      mockPhone.folder = OLD
      mockPhone.offchain = 5n
      const { restoreSwapWallet, getPhrase } = openApp()

      await expect(restoreSwapWallet(NEW, isFree)).rejects.toMatchObject({
        code: 'phraseInvalid'
      })
      expect(mockPhone.folder).toBe(OLD)
      expect(getPhrase()).toBeNull()

      await restoreSwapWallet(OLD, isFree)
      expect(getPhrase()).toBe(OLD)
    })
  })
})
