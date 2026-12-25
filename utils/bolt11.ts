import { decode, type Section } from 'light-bolt11-decoder'

import { BOLT11_NETWORK } from '@/config/network'

/** Seconds, from BOLT11 */
const DEFAULT_EXPIRY = 60 * 60

type Bolt11 = {
  /** Lowercase, without scheme */
  bolt11: string
  paymentHash: string
  /** Millisats, `null` when the payer has to choose */
  amountMsat: number | null
  description: string
  /** Unix milliseconds */
  expiresAt: number
}

/** `null` for anything that is not an invoice of the network of the app */
function decodeBolt11(value: string): Bolt11 | null {
  const invoice = value
    .trim()
    .replace(/^lightning:/i, '')
    .toLowerCase()

  try {
    const { sections } = decode(invoice)

    function find<Name extends Section['name']>(name: Name) {
      return sections.find(
        (section): section is Extract<Section, { name: Name }> =>
          section.name === name
      )
    }

    const paymentHash = find('payment_hash')?.value
    const timestamp = find('timestamp')?.value
    if (find('coin_network')?.value?.bech32 !== BOLT11_NETWORK) return null
    if (!paymentHash || !timestamp) return null

    return {
      bolt11: invoice,
      paymentHash,
      amountMsat: Number(find('amount')?.value ?? 0) || null,
      description: find('description')?.value ?? '',
      expiresAt: (timestamp + (find('expiry')?.value ?? DEFAULT_EXPIRY)) * 1000
    }
  } catch {
    return null
  }
}

export type { Bolt11 }
export { decodeBolt11 }
