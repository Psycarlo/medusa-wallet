import esplora from '@/api/esplora'
import { mockServer } from '@/tests/helpers/server'

describe('esplora api', () => {
  it('should use the fee rate that Bark would use', async () => {
    mockServer(() => ({ body: { '1': 9, '3': 2.001, '6': 1 } }))
    await expect(esplora.getFeeRate()).resolves.toBe(2.004)
  })

  it('should not make up a fee rate', async () => {
    mockServer(() => ({ body: {} }))
    await expect(esplora.getFeeRate()).resolves.toBeNull()
  })

  it('should count the block of the transaction', async () => {
    mockServer(({ url }) =>
      url.pathname.endsWith('/height')
        ? { body: 105 }
        : { body: { confirmed: true, block_height: 100 } }
    )
    await expect(esplora.getConfirmations('txid')).resolves.toBe(6)
  })

  it('should have no confirmations out of a block', async () => {
    const requests = mockServer(() => ({ body: { confirmed: false } }))
    await expect(esplora.getConfirmations('txid')).resolves.toBe(0)
    expect(requests).toHaveLength(1)
  })
})
