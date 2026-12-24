import { announceReceived, listenToReceived } from '@/utils/receivedPayments'

const payment = { sats: 21, inkey: 'inkey' }

describe('received payments', () => {
  it('should know whether a screen showed it', () => {
    expect(announceReceived(payment)).toBe(false)

    const show = jest.fn(() => true)
    const stop = listenToReceived(show)
    expect(announceReceived(payment)).toBe(true)
    expect(show).toHaveBeenCalledWith(payment)

    stop()
    expect(announceReceived(payment)).toBe(false)
  })

  it('should not count a screen that waits for something else', () => {
    const stop = listenToReceived(({ inkey }) => inkey === 'other')
    expect(announceReceived(payment)).toBe(false)
    stop()
  })
})
