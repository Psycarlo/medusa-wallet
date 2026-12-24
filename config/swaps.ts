import { NETWORK, type Network } from './network'

type ArkServer = {
  server: string
  /** Bitcoin transactions, with the API of esplora */
  esplora: string
  /** To open a transaction in the browser, `null` without a public one */
  explorer: string | null
  /** Blocks that boarded sats last before they have to be renewed */
  boardLifetime: number
  /** Only to ask what a payment costs. From the examples of BIP86 */
  sampleAddress: string
}

const ARK_SERVERS: Record<Network, ArkServer> = {
  mainnet: {
    server: 'https://ark.second.tech',
    esplora: 'https://mempool.second.tech/api',
    explorer: 'https://mempool.space/tx/',
    boardLifetime: 432,
    sampleAddress:
      'bc1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqkedrcr'
  },
  signet: {
    server: 'https://ark.signet.2nd.dev',
    esplora: 'https://esplora.signet.2nd.dev',
    explorer: 'https://mempool.space/signet/tx/',
    boardLifetime: 4320,
    sampleAddress:
      'tb1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqp3mvzv'
  },
  // The computer, seen from the Android emulator
  regtest: {
    server: 'http://10.0.2.2:3535',
    esplora: 'http://10.0.2.2:3003',
    explorer: null,
    boardLifetime: 4320,
    sampleAddress:
      'bcrt1p5cyxnuxmeuwuvkwfem96lqzszd02n6xdcjrs20cac6yqjjwudpxqvg32hk'
  }
}

export const ARK_SERVER = ARK_SERVERS[NETWORK]

/** Seconds that LNbits has to pay the swap wallet */
export const SWAP_INVOICE_EXPIRY = 30 * 60

/** Share of the amount that makes the quote warn about its fees */
export const HIGH_FEE_RATE = 0.03

/** Minutes between blocks, to say how long something takes */
export const BLOCK_MINUTES = 10

export const PHRASE_WORDS = 12
