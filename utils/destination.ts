import { bech32 } from '@scure/base'
import { decode, type Destination as DecodedDestination } from 'bitcoin-decoder'

import { NETWORK } from '@/config/network'
import type { TranslationKey } from '@/locales'

import { type Bolt11, decodeBolt11 } from './bolt11'
import { parseSats } from './number'

/** Things that can be read but not paid from here */
type UnsupportedReason =
  /** BOLT12 */
  | 'offer'
  | 'ark'
  /** LNURL-withdraw, -auth and -channel */
  | 'lnurl'
  /** Another Bitcoin network */
  | 'network'
  /** Keys, transactions, Nostr identities... */
  | 'notPayment'

type Destination =
  | { type: 'invoice'; invoice: Bolt11 }
  /** `address` is set when it came from a Lightning address */
  | { type: 'lnurl'; url: string; address?: string }
  | { type: 'onchain'; address: string; amount?: number; description?: string }
  | { type: 'unsupported'; reason: UnsupportedReason }
  | { type: 'invalid' }

const PROBLEMS: Record<UnsupportedReason, TranslationKey> = {
  offer: 'destinations.offer',
  ark: 'destinations.ark',
  lnurl: 'destinations.lnurl',
  network: 'destinations.network',
  notPayment: 'destinations.notPayment'
}

const LIGHTNING_ADDRESS = /^([a-z0-9\-_.+]+)@([a-z0-9\-.]+\.[a-z]{2,})$/i
const LNURL_MAX_LENGTH = 2000

function isLightningAddress(value: string) {
  return LIGHTNING_ADDRESS.test(value.trim())
}

function fromLightningAddress(value: string): Destination {
  const [, username, domain] = LIGHTNING_ADDRESS.exec(value) ?? []
  if (!username || !domain) return { type: 'invalid' }

  const address = `${username}@${domain}`.toLowerCase()
  return {
    type: 'lnurl',
    address,
    url: `https://${domain}/.well-known/lnurlp/${username}`.toLowerCase()
  }
}

function fromLnurl(value: string): Destination {
  try {
    const { prefix, bytes } = decodeBech32(value)
    const url = String.fromCharCode(...bytes)
    if (prefix !== 'lnurl') return { type: 'invalid' }
    return fromLnurlUrl(url)
  } catch {
    return { type: 'invalid' }
  }
}

function decodeBech32(value: string) {
  const { prefix, words } = bech32.decode(
    value.toLowerCase() as `${string}1${string}`,
    LNURL_MAX_LENGTH
  )
  return { prefix, bytes: bech32.fromWords(words) }
}

function fromLnurlUrl(url: string): Destination {
  if (!url.startsWith('https://')) return { type: 'invalid' }
  // `tag=login` asks to sign in instead of asking for a payment
  if (/[?&]tag=login(?:&|$)/i.test(url))
    return { type: 'unsupported', reason: 'lnurl' }
  return { type: 'lnurl', url }
}

/** Removes what wraps the destination in links, QR codes and copied text */
function unwrap(input: string) {
  // Long invoices get line breaks when copied from an email or a terminal
  const value = input.replaceAll(/\s+/g, '')
  return value.replace(/^lightning:(?:\/\/)?/i, '')
}

function getLightningParam(url: string) {
  const [, value] = /[?&]lightning=([^&#]+)/i.exec(url) ?? []
  try {
    return value && decodeURIComponent(value)
  } catch {
    return undefined
  }
}

function fromDecoded(
  destination: DecodedDestination,
  amount?: number,
  description?: string
): Destination {
  switch (destination.type) {
    case 'bolt11': {
      const invoice = decodeBolt11(destination.value)
      return invoice
        ? { type: 'invoice', invoice }
        : { type: 'unsupported', reason: 'network' }
    }
    case 'bitcoin-address': {
      const sats = parseSats(amount)
      return {
        type: 'onchain',
        address: destination.value,
        ...(sats && { amount: sats }),
        ...(description && { description })
      }
    }
    case 'lnaddress':
      return fromLightningAddress(destination.value)
    case 'lnurl':
      return fromLnurl(destination.value)
    case 'bolt12':
      return { type: 'unsupported', reason: 'offer' }
    case 'ark-address':
      return { type: 'unsupported', reason: 'ark' }
  }
}

/** LNbits refuses the invoices without an amount */
function canBePaid(destination: Destination) {
  if (destination.type === 'invoice') return !!destination.invoice.amountMsat
  return destination.type !== 'unsupported' && destination.type !== 'invalid'
}

/**
 * Understands everything a user can paste, scan or open: invoices, Lightning
 * addresses, LNURLs, Bitcoin addresses and links with any of them. Never
 * throws. Does not say if the destination answers: that needs a request.
 */
async function parseDestination(input: string): Promise<Destination> {
  const value = unwrap(input)
  if (!value) return { type: 'invalid' }

  if (isLightningAddress(value)) return fromLightningAddress(value)

  // LUD-17
  if (/^lnurlp:/i.test(value))
    return fromLnurlUrl(value.replace(/^lnurlp:(?:\/\/)?/i, 'https://'))
  if (/^(?:lnurlw|lnurlc|keyauth):/i.test(value))
    return { type: 'unsupported', reason: 'lnurl' }

  if (/^lnurl:/i.test(value) || /^lnurl1/i.test(value))
    return fromLnurl(value.replace(/^lnurl:(?:\/\/)?/i, ''))

  const lightning = getLightningParam(value)

  // Web page with the payment in it (LUD-01)
  if (/^https?:/i.test(value))
    return lightning ? parseDestination(lightning) : { type: 'invalid' }

  // The decoder reads invoices and addresses in `bitcoin:` links, not LNURLs
  if (/^bitcoin:/i.test(value) && lightning && /^lnurl1/i.test(lightning)) {
    const destination = fromLnurl(lightning)
    if (destination.type === 'lnurl') return destination
  }

  const decoded = await decode(value)
  if (!decoded.valid) return { type: 'invalid' }
  if (decoded.kind !== 'payment')
    return { type: 'unsupported', reason: 'notPayment' }

  const expected = NETWORK === 'mainnet' ? 'mainnet' : 'testnet'
  if (decoded.network !== 'unknown' && decoded.network !== expected)
    return { type: 'unsupported', reason: 'network' }

  // The first one is the best one that can be used: Lightning, then on-chain
  const results = decoded.destinations.map((destination) =>
    fromDecoded(
      destination,
      decoded.metadata?.amount,
      decoded.metadata?.description
    )
  )
  return results.find(canBePaid) ?? results[0] ?? { type: 'invalid' }
}

/**
 * The Bitcoin address in the input, for what can only be sent on-chain: links
 * can also have an invoice, which would go first. `null` without an address.
 */
async function parseBitcoinAddress(input: string) {
  const onchainPart = input.replace(/([?&])lightning=[^&#]*/i, '$1')
  const destination = await parseDestination(onchainPart)
  return destination.type === 'onchain' ? destination : null
}

/** Why it can't be paid, `null` when it can */
function getDestinationProblem(
  destination: Destination
): TranslationKey | null {
  if (destination.type === 'invalid') return 'destinations.invalid'
  if (destination.type === 'unsupported') return PROBLEMS[destination.reason]
  return null
}

export type { Destination }
export {
  getDestinationProblem,
  isLightningAddress,
  parseBitcoinAddress,
  parseDestination
}
