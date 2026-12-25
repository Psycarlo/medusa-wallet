import lnbits from '@/api/lnbits'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'
import { mockServer } from '@/tests/helpers/server'

/** Not a secret: `{}` signed with nothing */
const TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.c2lnbmF0dXJl'

const wallet = {
  id: 'second',
  name: 'Shop',
  adminkey: 'admin',
  inkey: 'in',
  balance_msat: 1_500_500,
  created_at: '2026-02-01T10:00:00+00:00'
}

const payment = {
  status: 'success',
  amount: -21_000,
  fee: -1000,
  memo: ' coffee ',
  time: '2026-02-01T10:00:00+00:00',
  bolt11: 'lnbc1',
  payment_hash: 'hash',
  wallet_id: 'second',
  preimage: 'preimage'
}

describe('lnbits api', () => {
  beforeEach(() => {
    // Servers can live in a path, and people write the last slash
    useSettingsStore.setState({ lnbitsUrl: 'https://example.com/lnbits/' })
    useAuthStore.setState({ accessToken: TOKEN })
  })

  describe('account', () => {
    it('should list the wallets from the oldest one', async () => {
      const requests = mockServer(() => ({
        body: {
          id: 'user',
          username: 'satoshi',
          email: null,
          wallets: [
            wallet,
            { ...wallet, id: 'first', created_at: '2025-01-01T10:00:00' }
          ]
        }
      }))

      const user = await lnbits.getUser()

      expect(user.wallets.map(({ id }) => id)).toEqual(['first', 'second'])
      expect(user).toMatchObject({ username: 'satoshi', email: '' })
      expect(user.wallets[1].balance).toBe(1500.5)
      expect(requests[0].url.href).toBe(
        'https://example.com/lnbits/api/v1/auth'
      )
      expect(requests[0].headers.Authorization).toBe(`Bearer ${TOKEN}`)
    })

    it('should sign up without an email', async () => {
      const requests = mockServer(({ method }) =>
        method === 'POST'
          ? { body: { access_token: TOKEN, id: 'link' } }
          : { body: { id: 'user', wallets: [wallet] } }
      )

      await expect(lnbits.register('satoshi', '', 'password')).resolves.toBe(
        TOKEN
      )

      expect(requests[0].body).toEqual({
        username: 'satoshi',
        password: 'password',
        password_repeat: 'password'
      })
      // The Lightning address comes with the account
      expect(requests[2].url.pathname).toBe('/lnbits/lnurlp/api/v1/links')
      expect(requests[2].headers['x-api-key']).toBe('admin')
    })

    it('should sign up without the extension of the addresses', async () => {
      mockServer(({ url }) =>
        url.pathname.endsWith('/register')
          ? { body: { access_token: TOKEN } }
          : { status: 404 }
      )
      await expect(
        lnbits.register('satoshi', 'a@b.c', 'password')
      ).resolves.toBe(TOKEN)
    })
  })

  describe('lightning address', () => {
    it('should skip the links that have none', async () => {
      mockServer(() => ({
        body: [
          { id: 1 },
          { id: 'tips', username: null },
          { id: 'medusa', username: 'bravefox7', lnurl: 'LNURL1' }
        ]
      }))
      await expect(lnbits.getPaylink('in')).resolves.toEqual({
        username: 'bravefox7',
        lnurl: 'LNURL1'
      })
    })

    it('should be null without links', async () => {
      mockServer(() => ({ body: [] }))
      await expect(lnbits.getPaylink('in')).resolves.toBeNull()
    })
  })

  describe('payments', () => {
    it('should ask only for what the filters say', async () => {
      const requests = mockServer(() => ({ body: { data: [payment] } }))

      const [transaction] = await lnbits.getPayments('in', {
        limit: 20,
        offset: 40,
        direction: 'out',
        search: 'coffee',
        from: Date.UTC(2026, 0, 1)
      })

      expect(Object.fromEntries(requests[0].url.searchParams)).toEqual({
        sortby: 'time',
        direction: 'desc',
        limit: '20',
        offset: '40',
        'amount[lt]': '0',
        search: 'coffee',
        'time[ge]': '2026-01-01T00:00:00.000Z'
      })
      expect(transaction).toEqual({
        id: 'hash',
        type: 'out',
        state: 'success',
        sats: 21,
        fee: 1,
        note: 'coffee',
        timestamp: Date.UTC(2026, 1, 1, 10),
        walletId: 'second',
        bolt11: 'lnbc1',
        preimage: 'preimage'
      })
    })

    it('should ask for the ones that ended', async () => {
      const requests = mockServer(() => ({ body: { data: [] } }))
      await lnbits.getPayments('in', { limit: 20, status: 'ended' })
      await lnbits.getPayments('in', { limit: 20, status: 'pending' })
      const [ended, pending] = requests.map(({ url }) => url.searchParams)
      expect(ended.get('status[ne]')).toBe('pending')
      expect(ended.has('status')).toBe(false)
      expect(pending.get('status')).toBe('pending')
    })

    it.each([
      [{}, {}],
      [{ comment: 'Thanks' }, { comment: 'Thanks' }],
      [
        { successAction: { message: 'Code 42' } },
        { success_action: { tag: 'message', message: 'Code 42' } }
      ],
      [
        { successAction: { message: 'Ticket', url: 'https://example.com' } },
        {
          success_action: {
            tag: 'url',
            description: 'Ticket',
            url: 'https://example.com'
          }
        }
      ]
    ])(
      'should keep with the payment what is known: %j',
      async (notes, extra) => {
        const requests = mockServer(() => ({ body: payment }))
        await lnbits.payInvoice('lnbc1', 'admin', notes)
        expect(requests[0].body).toEqual({ out: true, bolt11: 'lnbc1', extra })
      }
    )

    it.each([
      [{ paid: true }, 'success'],
      [{ paid: false, status: 'failed' }, 'failed'],
      [{ paid: false, details: { ...payment, status: 'failed' } }, 'failed'],
      [{ paid: false }, 'pending'],
      // States of the future are not failures
      [{ paid: false, status: 'held' }, 'pending']
    ])('should read the state in %j', async (body, state) => {
      mockServer(() => ({ body }))
      await expect(lnbits.getPaymentState('hash', 'in')).resolves.toBe(state)
    })

    it('should tell an unknown payment from a broken server', async () => {
      mockServer(() => ({ status: 404 }))
      await expect(lnbits.getPaymentState('hash', 'in')).resolves.toBeNull()

      mockServer(() => ({ status: 500 }))
      await expect(lnbits.getPaymentState('hash', 'in')).rejects.toThrow(
        'Request failed'
      )
    })

    it('should create an invoice in sats', async () => {
      const requests = mockServer(() => ({ body: payment }))
      await expect(lnbits.createInvoice(500, 'in', 'tea')).resolves.toEqual({
        bolt11: 'lnbc1',
        paymentHash: 'hash'
      })
      expect(requests[0].body).toEqual({
        out: false,
        unit: 'sat',
        amount: 500,
        memo: 'tea'
      })
    })

    it('should round the fee reserve up to sats', async () => {
      const requests = mockServer(() => ({ body: { fee_reserve: 2001 } }))
      await expect(lnbits.getFeeReserve('lnbc1')).resolves.toBe(3)
      expect(requests[0].url.searchParams.get('invoice')).toBe('lnbc1')
    })
  })

  describe('server', () => {
    it('should know an LNbits server from any other page', async () => {
      const requests = mockServer(() => ({ body: { server_time: 1 } }))
      await lnbits.checkServer('lnbits.example.com/')
      expect(requests[0].url.href).toBe(
        'https://lnbits.example.com/api/v1/health'
      )

      mockServer(() => ({ body: '<html></html>' }))
      await expect(lnbits.checkServer('example.com')).rejects.toThrow('invalid')
    })

    it('should listen in the same server, with the same security', () => {
      expect(lnbits.getWalletSocketUrl('in')).toBe(
        'wss://example.com/lnbits/api/v1/ws/in'
      )
      useSettingsStore.setState({ lnbitsUrl: 'http://192.168.1.5:5000' })
      expect(lnbits.getWalletSocketUrl('in')).toBe(
        'ws://192.168.1.5:5000/api/v1/ws/in'
      )
    })
  })
})
