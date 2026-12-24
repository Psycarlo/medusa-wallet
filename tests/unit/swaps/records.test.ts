import { findOnchainSend, findRecords } from '@/swaps/records'

const START = Date.parse('2026-01-01T10:00:00Z')
const ADDRESS = 'bc1qdestination'

type SwapRecord = Parameters<typeof findOnchainSend>[0][number]

function createRecord(record: Partial<SwapRecord> = {}): SwapRecord {
  return {
    id: 1,
    status: 'pending',
    subsystemName: 'bark.round',
    subsystemKind: 'offboard',
    metadataJson: '{}',
    sentToAddresses: [`{"type":"bitcoin","value":"${ADDRESS}"}`],
    outputVtxoIds: [],
    createdAt: '2026-01-01T10:00:05Z',
    ...record
  }
}

function find(...records: SwapRecord[]) {
  return findOnchainSend(records, ADDRESS, START)
}

describe('swap records', () => {
  it('should tell a board from an offboard', () => {
    const board = createRecord({ id: 2, subsystemKind: 'board' })
    const named = createRecord({
      id: 3,
      subsystemKind: 'refresh',
      subsystemName: 'bark.board'
    })
    const records = [createRecord(), board, named]
    expect(findRecords(records, 'board', START)).toEqual([named, board])
    expect(findRecords(records, 'offboard', START)).toEqual([records[0]])
  })

  it('should not take the record of an earlier swap', () => {
    const old = createRecord({ createdAt: '2026-01-01T09:59:00Z' })
    expect(find(old)).toBeNull()
    // The clocks of the wallet and the app are not the same
    const close = createRecord({ createdAt: '2026-01-01T09:59:59Z' })
    expect(find(close)).toEqual({ state: 'pending' })
    // Missing a payment would repeat it
    expect(find(createRecord({ createdAt: '?' }))).toEqual({ state: 'pending' })
  })

  it('should know how a payment ended', () => {
    expect(find()).toBeNull()
    expect(find(createRecord())).toEqual({ state: 'pending' })
    expect(find(createRecord({ status: 'failed' }))).toEqual({ state: 'none' })
    expect(find(createRecord({ status: 'canceled' }))).toEqual({
      state: 'none'
    })
    expect(find(createRecord({ status: 'successful' }))).toEqual({
      state: 'paid',
      proof: null
    })
  })

  it('should be paid from the moment that there is a transaction', () => {
    const metadataJson = '{"offboard_txid":"txid"}'
    expect(find(createRecord({ metadataJson }))).toEqual({
      state: 'paid',
      proof: 'txid'
    })
    expect(
      find(createRecord({ metadataJson: '{"offboard_tx":"0200"}' }))
    ).toEqual({ state: 'paid', proof: null })
  })

  it('should prefer the last one to the same address', () => {
    const failed = createRecord({ id: 1, status: 'failed' })
    const paid = createRecord({
      id: 2,
      status: 'successful',
      sentToAddresses: [ADDRESS.toUpperCase()],
      metadataJson: '{"txid":"second"}'
    })
    const other = createRecord({ id: 3, sentToAddresses: ['bc1qother'] })
    expect(find(failed, other, paid)).toEqual({
      state: 'paid',
      proof: 'second'
    })
  })
})
