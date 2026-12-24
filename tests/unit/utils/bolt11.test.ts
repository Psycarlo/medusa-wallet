import {
  AMOUNTLESS_INVOICE,
  INVOICE,
  SIGNET_INVOICE
} from '@/tests/helpers/fixtures'
import { decodeBolt11 } from '@/utils/bolt11'

describe('decodeBolt11', () => {
  it('should read an invoice', () => {
    expect(decodeBolt11(INVOICE.bolt11)).toEqual({
      bolt11: INVOICE.bolt11,
      paymentHash: INVOICE.paymentHash,
      amountMsat: INVOICE.sats * 1000,
      description: INVOICE.description,
      expiresAt: INVOICE.expiresAt
    })
  })

  it('should give the same for a QR code or a link', () => {
    const invoice = decodeBolt11(INVOICE.bolt11)
    expect(decodeBolt11(`LIGHTNING:${INVOICE.bolt11.toUpperCase()}`)).toEqual(
      invoice
    )
    expect(decodeBolt11(` ${INVOICE.bolt11}\n`)).toEqual(invoice)
  })

  it('should know when there is no amount', () => {
    expect(decodeBolt11(AMOUNTLESS_INVOICE)).toMatchObject({
      amountMsat: null,
      // One hour, when the invoice does not say it
      expiresAt: (1_496_314_658 + 3600) * 1000
    })
  })

  it('should refuse what is not an invoice of this network', () => {
    expect(decodeBolt11(SIGNET_INVOICE)).toBeNull()
    expect(decodeBolt11(INVOICE.bolt11.slice(0, -1))).toBeNull()
    expect(decodeBolt11('lnbc')).toBeNull()
    expect(decodeBolt11('')).toBeNull()
  })
})
