import type { Transaction } from '@/types/transaction'

/** Payments already taken from each wallet, `null` when there are no more */
type HistoryCursor = Record<string, number | null>

type HistoryPage = {
  transactions: Transaction[]
  /** `null` when every wallet reached its end */
  next: HistoryCursor | null
}

type FetchPayments = (
  walletId: string,
  offset: number,
  limit: number
) => Promise<Transaction[]>

/** Pages in a row that can come out empty before showing what there is */
const MAX_EMPTY_PAGES = 5

/** A payment between two wallets of the account has the same hash in both */
function getTransactionKey({ walletId, type, id }: Transaction) {
  return `${walletId}:${type}:${id}`
}

function createHistoryCursor(walletIds: string[]): HistoryCursor {
  return Object.fromEntries(walletIds.map((id) => [id, 0]))
}

/**
 * LNbits lists the payments of one wallet at a time. This takes the newest
 * `limit` payments of all of them and remembers how far each one got.
 */
async function fetchMergedPage(
  fetchPayments: FetchPayments,
  cursor: HistoryCursor,
  limit: number
): Promise<HistoryPage> {
  const active = Object.entries(cursor).filter(
    (entry): entry is [string, number] => entry[1] !== null
  )
  const lists = await Promise.all(
    active.map(([walletId, offset]) => fetchPayments(walletId, offset, limit))
  )

  const transactions = lists
    .flat()
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limit)

  const next = { ...cursor }
  active.forEach(([walletId, offset], index) => {
    const fetched = lists[index].length
    const taken = transactions.filter(
      (transaction) => transaction.walletId === walletId
    ).length
    const finished = fetched < limit && taken === fetched
    next[walletId] = finished ? null : offset + taken
  })

  const hasMore = Object.values(next).some((offset) => offset !== null)
  return { transactions, next: hasMore ? next : null }
}

/**
 * Same, keeping only the payments that pass `filter`. Goes on until it finds
 * something, so a list does not stop at a page without results.
 */
async function fetchHistoryPage(
  fetchPayments: FetchPayments,
  cursor: HistoryCursor,
  limit: number,
  filter?: (transaction: Transaction) => boolean
): Promise<HistoryPage> {
  let page = await fetchMergedPage(fetchPayments, cursor, limit)
  if (!filter) return page

  let transactions = page.transactions.filter(filter)
  for (let i = 1; i < MAX_EMPTY_PAGES; i++) {
    if (transactions.length > 0 || !page.next) break
    // Each page starts where the previous one ended
    // oxlint-disable-next-line no-await-in-loop
    page = await fetchMergedPage(fetchPayments, page.next, limit)
    transactions = page.transactions.filter(filter)
  }

  return { transactions, next: page.next }
}

/** Payments received while scrolling push the rest down: drop the repeated */
function joinPages(pages: HistoryPage[]): Transaction[] {
  const byKey = new Map<string, Transaction>()
  for (const transaction of pages.flatMap((page) => page.transactions)) {
    const key = getTransactionKey(transaction)
    if (!byKey.has(key)) byKey.set(key, transaction)
  }
  return [...byKey.values()]
}

/** The server also finds text in fields the user can't see */
function matchesSearch({ note, sats }: Transaction, search: string) {
  const text = search.trim().toLowerCase()
  if (!text) return true
  return (
    !!note?.toLowerCase().includes(text) ||
    String(Math.floor(sats)).includes(text)
  )
}

/** An invoice that expired is no news, a payment that failed is */
function isNews({ state, type }: Transaction) {
  return state !== 'failed' || type === 'out'
}

function isSameDay(a: number, b: number) {
  return new Date(a).toDateString() === new Date(b).toDateString()
}

type HistoryItem =
  | { type: 'day'; timestamp: number }
  | { type: 'payment'; transaction: Transaction }

/** Adds a row in front of the payments of each day */
function groupByDay(transactions: Transaction[]): HistoryItem[] {
  return transactions.flatMap((transaction, index): HistoryItem[] => {
    const { timestamp } = transaction
    const previous = transactions[index - 1]
    const item: HistoryItem = { type: 'payment', transaction }

    return previous && isSameDay(previous.timestamp, timestamp)
      ? [item]
      : [{ type: 'day', timestamp }, item]
  })
}

export type { HistoryItem, HistoryPage }
export {
  createHistoryCursor,
  fetchHistoryPage,
  getTransactionKey,
  groupByDay,
  isNews,
  isSameDay,
  joinPages,
  matchesSearch
}
