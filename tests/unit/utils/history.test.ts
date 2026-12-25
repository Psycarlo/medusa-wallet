import { createTransaction } from '@/tests/helpers/fixtures'
import type { Transaction } from '@/types/transaction'
import {
  createHistoryCursor,
  fetchHistoryPage,
  groupByDay,
  type HistoryPage,
  isNews,
  joinPages,
  matchesSearch
} from '@/utils/history'

const DAY = 24 * 60 * 60 * 1000

/** Server with these payments in each wallet, the newest first */
function createServer(payments: Record<string, number[]>) {
  return jest.fn((walletId: string, offset: number, limit: number) =>
    Promise.resolve(
      payments[walletId]
        .map((timestamp) =>
          createTransaction({ id: String(timestamp), walletId, timestamp })
        )
        .slice(offset, offset + limit)
    )
  )
}

async function fetchAll(
  fetchPayments: ReturnType<typeof createServer>,
  walletIds: string[],
  limit: number
) {
  const pages: HistoryPage[] = []
  let cursor = createHistoryCursor(walletIds) as HistoryPage['next']
  while (cursor) {
    // oxlint-disable-next-line no-await-in-loop
    const page = await fetchHistoryPage(fetchPayments, cursor, limit)
    pages.push(page)
    cursor = page.next
  }
  return pages
}

function getTimes(transactions: Transaction[]) {
  return transactions.map(({ timestamp }) => timestamp)
}

describe('history', () => {
  it.each([1, 2, 3, 5, 100])(
    'should list the payments of every wallet in order, %i at a time',
    async (limit) => {
      const server = createServer({ a: [9, 7, 6, 1], b: [8, 5], c: [] })
      const pages = await fetchAll(server, ['a', 'b', 'c'], limit)
      expect(getTimes(joinPages(pages))).toEqual([9, 8, 7, 6, 5, 1])
    }
  )

  it('should stop asking a wallet that reached its end', async () => {
    const server = createServer({ a: [9, 8, 7, 6, 5], b: [10] })
    await fetchAll(server, ['a', 'b'], 2)
    expect(server.mock.calls.filter(([id]) => id === 'b')).toHaveLength(1)
  })

  it('should have nothing to show without wallets', async () => {
    await expect(
      fetchHistoryPage(createServer({}), createHistoryCursor([]), 10)
    ).resolves.toEqual({ transactions: [], next: null })
  })

  describe('with a filter', () => {
    const server = createServer({ a: [9, 8, 7, 6, 5, 4, 3, 2, 1] })
    const cursor = createHistoryCursor(['a'])

    it('should go on until it finds something', async () => {
      const page = await fetchHistoryPage(
        server,
        cursor,
        2,
        ({ timestamp }) => timestamp === 4
      )
      expect(getTimes(page.transactions)).toEqual([4])
      expect(page.next).toEqual({ a: 6 })
    })

    it('should not go on forever', async () => {
      server.mockClear()
      const page = await fetchHistoryPage(server, cursor, 1, () => false)
      expect(page.transactions).toEqual([])
      expect(page.next).toEqual({ a: 5 })
      expect(server).toHaveBeenCalledTimes(5)
    })
  })

  it('should not repeat a payment, except between two own wallets', () => {
    const payment = createTransaction({ id: 'hash', walletId: 'a' })
    const other = createTransaction({ id: 'hash', walletId: 'b', type: 'out' })
    const pages = [
      { transactions: [payment, other], next: null },
      { transactions: [payment], next: null }
    ]
    expect(joinPages(pages)).toEqual([payment, other])
  })

  it('should search what the user can see', () => {
    const payment = createTransaction({ note: 'Coffee', sats: 1234.9 })
    expect(matchesSearch(payment, '')).toBe(true)
    expect(matchesSearch(payment, ' coffee ')).toBe(true)
    expect(matchesSearch(payment, '1234')).toBe(true)
    expect(matchesSearch(payment, '12349')).toBe(false)
    expect(matchesSearch(createTransaction({ sats: 5 }), 'coffee')).toBe(false)
  })

  it('should tell about a payment that failed, not about an old invoice', () => {
    const payment = createTransaction({ type: 'out', state: 'failed' })
    const invoice = createTransaction({ type: 'in', state: 'failed' })
    const received = createTransaction({ type: 'in', state: 'success' })
    expect([payment, invoice, received].map(isNews)).toEqual([
      true,
      false,
      true
    ])
  })

  it('should add a row for each day', () => {
    const items = groupByDay(
      [2 * DAY + 2, 2 * DAY + 1, 1].map((timestamp) =>
        createTransaction({ timestamp })
      )
    )
    expect(items.map(({ type }) => type)).toEqual([
      'day',
      'payment',
      'payment',
      'day',
      'payment'
    ])
    expect(groupByDay([])).toEqual([])
  })
})
