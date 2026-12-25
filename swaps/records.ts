import type { SendState } from './types'

/**
 * Reads the history of the swap wallet to know how something ended. The
 * wallet writes there before it asks the server for anything, so after a
 * crash its history is what tells if the sats left.
 *
 * Ported from Swaptopia (MIT, Copyright (c) 2026 grubles), see
 * `swaps/LICENSE-swaptopia`.
 */

/** The part of a `Movement` of Bark that is read */
type SwapRecord = {
  id: number
  /** `pending`, `successful`, `failed` or `canceled` */
  status: string
  subsystemName: string
  subsystemKind: string
  metadataJson: string
  sentToAddresses: string[]
  outputVtxoIds: string[]
  createdAt: string
}

const RECORD_KINDS = {
  // `offboard` is the opposite of `board`
  board: /(?:^|[^f])board/i,
  offboard: /offboard/i
}

/** The clock of the wallet can be a bit behind the one of the app */
const CLOCK_MARGIN = 2000

/** Newest first */
function findRecords<T extends SwapRecord>(
  records: T[],
  kind: keyof typeof RECORD_KINDS,
  since: number
) {
  return (
    records
      .filter(({ subsystemName, subsystemKind, createdAt }) => {
        const pattern = RECORD_KINDS[kind]
        if (!pattern.test(subsystemKind) && !pattern.test(subsystemName))
          return false
        // A date that can't be read is kept: missing a record is worse
        const time = Date.parse(createdAt)
        return Number.isNaN(time) || time >= since - CLOCK_MARGIN
      })
      // They are numbered in order
      .sort((a, b) => b.id - a.id)
  )
}

function isFailed({ status }: SwapRecord) {
  return /^(?:failed|cancell?ed)$/i.test(status)
}

function parseJson(json: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(json)
    return value && typeof value === 'object' ? { ...value } : {}
  } catch {
    return {}
  }
}

/** Either an address or `{"type":"bitcoin","value":"bc1..."}` */
function isSentTo(record: SwapRecord, address: string) {
  return record.sentToAddresses.some((entry) => {
    const { value } = parseJson(entry)
    const destination = typeof value === 'string' ? value : entry
    return destination.toLowerCase() === address.toLowerCase()
  })
}

/** Txid of a transaction that is in the metadata of its record */
function getRecordTxid({ metadataJson }: SwapRecord) {
  const { offboard_txid: offboardTxid, txid } = parseJson(metadataJson)
  if (typeof offboardTxid === 'string') return offboardTxid
  return typeof txid === 'string' ? txid : null
}

/** How a payment to a bitcoin address ended, `null` when it never started */
function findOnchainSend(
  records: SwapRecord[],
  address: string,
  since: number
): SendState | null {
  const sends = findRecords(records, 'offboard', since)
  const record = sends.find((send) => isSentTo(send, address)) ?? sends[0]
  if (!record) return null
  if (isFailed(record)) return { state: 'none' }

  // The txid is there from the moment that the transaction goes out
  const proof = getRecordTxid(record)
  const { offboard_tx: transaction } = parseJson(record.metadataJson)
  if (proof || transaction || /^successful$/i.test(record.status))
    return { state: 'paid', proof }
  return { state: 'pending' }
}

export { findOnchainSend, findRecords, getRecordTxid, isFailed }
