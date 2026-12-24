import lnurl from '@/api/lnurl'
import { INVOICE } from '@/tests/helpers/fixtures'
import { mockServer } from '@/tests/helpers/server'

const URL = 'https://example.com/.well-known/lnurlp/satoshi'
const CALLBACK = 'https://example.com/pay?id=7'

const payRequest = {
  tag: 'payRequest',
  callback: CALLBACK,
  minSendable: 1500,
  maxSendable: 10_999,
  metadata: '[["text/identifier","satoshi@example.com"],["text/plain","Tips"]]'
}

describe('lnurl api', () => {
  describe('getPayRequest', () => {
    it('should round the limits to sats that the server takes', async () => {
      mockServer(() => ({ body: { ...payRequest, commentAllowed: 50 } }))
      await expect(lnurl.getPayRequest(URL)).resolves.toEqual({
        callback: CALLBACK,
        min: 2,
        max: 10,
        maxComment: 50,
        description: 'Tips'
      })
    })

    it('should work without a description or comments', async () => {
      mockServer(() => ({ body: { ...payRequest, metadata: 'broken' } }))
      await expect(lnurl.getPayRequest(URL)).resolves.toMatchObject({
        maxComment: 0,
        description: undefined
      })
    })

    it.each([
      ['withdraw', { ...payRequest, tag: 'withdrawRequest' }],
      ['limits upside down', { ...payRequest, maxSendable: 1000 }],
      ['no sats between the limits', { ...payRequest, maxSendable: 1900 }],
      ['error', { status: 'ERROR', reason: 'Unknown user' }]
    ])('should refuse: %s', async (_, body) => {
      mockServer(() => ({ body }))
      await expect(lnurl.getPayRequest(URL)).rejects.toMatchObject({
        code: 'invalid'
      })
    })
  })

  describe('getInvoice', () => {
    it('should ask for the amount and keep the callback as it is', async () => {
      const requests = mockServer(() => ({ body: { pr: INVOICE.bolt11 } }))
      const invoice = await lnurl.getInvoice(CALLBACK, INVOICE.sats, 'Thanks!')

      expect(invoice).toEqual({
        bolt11: INVOICE.bolt11,
        successAction: undefined
      })
      expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({
        id: '7',
        amount: '250000000',
        comment: 'Thanks!'
      })
    })

    it.each([
      ['another amount', { pr: INVOICE.bolt11 }],
      ['something else', { pr: 'lnbc1' }]
    ])('should never pay an invoice for %s', async (_, body) => {
      mockServer(() => ({ body }))
      await expect(
        lnurl.getInvoice(CALLBACK, INVOICE.sats - 1)
      ).rejects.toMatchObject({ code: 'invalid' })
    })

    it.each([
      [{ tag: 'message', message: 'Hi' }, { message: 'Hi' }],
      [
        { tag: 'url', description: 'Ticket', url: 'https://example.com/7' },
        { message: 'Ticket', url: 'https://example.com/7' }
      ],
      // Only links that a browser opens safely
      [{ tag: 'url', description: 'x', url: 'intent://x' }, undefined],
      [{ tag: 'aes', description: 'x' }, undefined]
    ])('should read the success action %j', async (successAction, expected) => {
      mockServer(() => ({ body: { pr: INVOICE.bolt11, successAction } }))
      const invoice = await lnurl.getInvoice(CALLBACK, INVOICE.sats)
      expect(invoice.successAction).toEqual(expected)
    })
  })
})
