import {
  ADDRESS,
  AMOUNTLESS_INVOICE,
  INVOICE,
  SIGNET_INVOICE
} from '@/tests/helpers/fixtures'
import {
  getDestinationProblem,
  isLightningAddress,
  parseBitcoinAddress,
  parseDestination
} from '@/utils/destination'

const LNURL =
  'LNURL1DP68GURN8GHJ7AMPD3KX2APWD4JKGATNVYHXY730D3H82UNVWQHNJ6Z5VFVHS7YRG52'
const LNURL_DESTINATION = {
  type: 'lnurl',
  url: 'https://wallet.medusa.bz/lnurlp/9hTbYx'
}
const ARK_ADDRESS =
  'tark1pem36wcfzqqp546js6p0sfchhf78vadpesshk2w40xglj2y84ywmznsfu7zz8q6fzqypgpq22n7xxy7pu9jachh8m76ua57khufcvltmj8emtpeveh2x7lwqgenwkv'
const NPUB = 'npub1xtscya34g58tk0z605fvr788k263gsu6cy9x0mhnm87echrgufzsevkk5s'

const invoice = {
  type: 'invoice',
  invoice: expect.objectContaining({ bolt11: INVOICE.bolt11 })
}
const address = {
  type: 'lnurl',
  address: 'satoshi@medusa.bz',
  url: 'https://medusa.bz/.well-known/lnurlp/satoshi'
}

describe('parseDestination', () => {
  beforeEach(() => {
    globalThis.fetch = jest.fn(() => Promise.reject(new Error('No requests')))
  })

  it.each([
    ['invoice', INVOICE.bolt11],
    ['QR code', INVOICE.bolt11.toUpperCase()],
    ['link', `lightning:${INVOICE.bolt11}`],
    ['link of a QR code', `LIGHTNING://${INVOICE.bolt11.toUpperCase()}`],
    ['with line breaks', ` ${INVOICE.bolt11.replace('lnbc2500u', '$&\n ')}\n`],
    [
      'next to an address',
      `bitcoin:${ADDRESS.segwit}?amount=0.0025&lightning=${INVOICE.bolt11}`
    ],
    ['web page', `https://shop.test/pay?lightning=${INVOICE.bolt11}`]
  ])('should read an invoice: %s', async (_, input) => {
    await expect(parseDestination(input)).resolves.toEqual(invoice)
  })

  it('should choose what can be paid when a link has several', async () => {
    // LNbits refuses the invoices without an amount
    await expect(
      parseDestination(
        `bitcoin:${ADDRESS.segwit}?amount=0.0005&lightning=${AMOUNTLESS_INVOICE}`
      )
    ).resolves.toMatchObject({
      type: 'onchain',
      address: ADDRESS.segwit,
      amount: 50_000
    })
  })

  it('should read an invoice without an amount', async () => {
    await expect(parseDestination(AMOUNTLESS_INVOICE)).resolves.toMatchObject({
      type: 'invoice',
      invoice: { amountMsat: null }
    })
  })

  it.each([
    'satoshi@medusa.bz',
    ' Satoshi@Medusa.bz',
    'lightning:satoshi@medusa.bz'
  ])('should read a Lightning address: %s', async (input) => {
    await expect(parseDestination(input)).resolves.toEqual(address)
  })

  it.each([
    LNURL,
    LNURL.toLowerCase(),
    `lightning:${LNURL}`,
    `lnurl:${LNURL}`,
    `https://shop.test/?lightning=${LNURL}`,
    `bitcoin:${ADDRESS.segwit}?lightning=${LNURL}`
  ])('should read an LNURL: %s', async (input) => {
    const destination = await parseDestination(input)
    expect(destination).toMatchObject({ type: 'lnurl' })
    expect(destination).toHaveProperty(
      'url',
      expect.stringMatching(/^https:\/\/wallet\.medusa\.bz\/lnurlp\//)
    )
  })

  it('should read the links of LUD-17', async () => {
    await expect(
      parseDestination('lnurlp://wallet.medusa.bz/lnurlp/9hTbYx')
    ).resolves.toEqual(LNURL_DESTINATION)
    await expect(
      parseDestination('keyauth://site.test/login?k1=0')
    ).resolves.toEqual({ type: 'unsupported', reason: 'lnurl' })
    await expect(
      parseDestination('lnurlp://site.test/login?tag=login&k1=0')
    ).resolves.toEqual({ type: 'unsupported', reason: 'lnurl' })
  })

  it('should read a bitcoin address', async () => {
    await expect(parseDestination(ADDRESS.taproot)).resolves.toEqual({
      type: 'onchain',
      address: ADDRESS.taproot
    })
    await expect(
      parseDestination(`bitcoin:${ADDRESS.segwit}?amount=0.0005&message=Rent`)
    ).resolves.toEqual({
      type: 'onchain',
      address: ADDRESS.segwit,
      amount: 50_000,
      description: 'Rent'
    })
    await expect(
      parseDestination(`BITCOIN:${ADDRESS.segwit.toUpperCase()}`)
    ).resolves.toMatchObject({ type: 'onchain' })
  })

  it.each([
    ['network', ADDRESS.signet],
    ['network', SIGNET_INVOICE],
    ['network', ARK_ADDRESS],
    ['notPayment', NPUB]
  ])('should say what is wrong: %s', async (reason, input) => {
    await expect(parseDestination(input)).resolves.toEqual({
      type: 'unsupported',
      reason
    })
  })

  it('should not tell anybody that it was opened', async () => {
    await parseDestination(LNURL)
    await parseDestination('satoshi@medusa.bz')
    await parseDestination(`https://shop.test/?lightning=${LNURL}`)
    expect(globalThis.fetch).not.toHaveBeenCalled()
  })

  it.each([
    '',
    '   ',
    'hello',
    '%',
    'lightning:',
    'bitcoin:',
    'https://medusa.bz',
    'https://shop.test/?lightning=%E0%A4%A',
    `${ADDRESS.segwit.slice(0, -1)}z`,
    INVOICE.bolt11.slice(0, -1),
    LNURL.slice(0, -1)
  ])('should not trust: %s', async (input) => {
    await expect(parseDestination(input)).resolves.toEqual({ type: 'invalid' })
  })
})

describe('parseBitcoinAddress', () => {
  it.each([
    `bitcoin:${ADDRESS.segwit}?amount=0.0025&lightning=${INVOICE.bolt11}`,
    `bitcoin:${ADDRESS.segwit}?lightning=${INVOICE.bolt11}&amount=0.0025`,
    `BITCOIN:${ADDRESS.segwit.toUpperCase()}?amount=0.0025&LIGHTNING=${LNURL}`
  ])('should find the address next to an invoice: %s', async (input) => {
    await expect(parseBitcoinAddress(input)).resolves.toEqual({
      type: 'onchain',
      address: ADDRESS.segwit,
      amount: 250_000
    })
  })

  it('should read an address alone', async () => {
    await expect(parseBitcoinAddress(ADDRESS.taproot)).resolves.toEqual({
      type: 'onchain',
      address: ADDRESS.taproot
    })
  })

  it.each([
    INVOICE.bolt11,
    'satoshi@medusa.bz',
    ADDRESS.signet,
    `https://shop.test/?lightning=${LNURL}`,
    'hello',
    ''
  ])('should not find one in: %s', async (input) => {
    await expect(parseBitcoinAddress(input)).resolves.toBeNull()
  })
})

describe('getDestinationProblem', () => {
  it('should only be there when it can not be paid', () => {
    expect(getDestinationProblem({ type: 'invalid' })).toBe(
      'destinations.invalid'
    )
    expect(getDestinationProblem({ type: 'unsupported', reason: 'ark' })).toBe(
      'destinations.ark'
    )
    expect(getDestinationProblem({ type: 'onchain', address: '' })).toBeNull()
  })
})

describe('isLightningAddress', () => {
  it.each(['medusa@medusa.bz', 'a.b-c_d+tag@pay.example.com', ' a@b.co '])(
    'should accept %s',
    (value) => expect(isLightningAddress(value)).toBe(true)
  )

  it.each([
    '@medusa.bz',
    'psycarlo@',
    '  @medusa.bz',
    'psycarlo@medusa',
    'psycarlo@medusa.s',
    'psy carlo@medusa.bz'
  ])('should refuse %s', (value) =>
    expect(isLightningAddress(value)).toBe(false)
  )
})
