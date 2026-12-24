import { openWalletSocket } from '@/api/walletSocket'

class FakeSocket extends EventTarget {
  static opened: FakeSocket[] = []
  closed = false

  constructor(readonly url: string) {
    super()
    FakeSocket.opened.push(this)
  }

  receive(data: unknown) {
    this.dispatchEvent(Object.assign(new Event('message'), { data }))
  }

  drop() {
    this.dispatchEvent(new Event('close'))
  }

  close() {
    this.closed = true
    this.drop()
  }
}

function createMessage(payment: object) {
  return JSON.stringify({ wallet_balance: 5, payment })
}

const URL = 'wss://example.com/api/v1/ws/in'
const payment = { payment_hash: 'hash', amount: -21_000, status: 'success' }

describe('openWalletSocket', () => {
  const onPayment = jest.fn()
  const onReconnect = jest.fn()

  function open() {
    return openWalletSocket(URL, { onPayment, onReconnect })
  }

  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
    FakeSocket.opened = []
    globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket
  })
  afterEach(() => jest.useRealTimers())

  it('should tell the payments of the wallet', () => {
    open()
    const [socket] = FakeSocket.opened
    expect(socket.url).toBe(URL)

    socket.receive(createMessage(payment))
    socket.receive(createMessage({ ...payment, amount: 1500, status: 'x' }))

    expect(onPayment.mock.calls).toEqual([
      [{ paymentHash: 'hash', type: 'out', sats: 21, state: 'success' }],
      [{ paymentHash: 'hash', type: 'in', sats: 1.5, state: 'pending' }]
    ])
  })

  it('should ignore everything else', () => {
    open()
    const [socket] = FakeSocket.opened
    for (const data of ['hi', '{}', '{"payment":null}', new ArrayBuffer(1)])
      socket.receive(data)
    expect(onPayment).not.toHaveBeenCalled()
  })

  it('should come back after a drop, waiting longer each time', () => {
    open()
    FakeSocket.opened[0].dispatchEvent(new Event('open'))
    expect(onReconnect).not.toHaveBeenCalled()

    FakeSocket.opened[0].drop()
    jest.advanceTimersByTime(999)
    expect(FakeSocket.opened).toHaveLength(1)
    jest.advanceTimersByTime(1)
    expect(FakeSocket.opened).toHaveLength(2)

    FakeSocket.opened[1].drop()
    jest.advanceTimersByTime(1999)
    expect(FakeSocket.opened).toHaveLength(2)
    jest.advanceTimersByTime(1)
    expect(FakeSocket.opened).toHaveLength(3)

    FakeSocket.opened[2].dispatchEvent(new Event('open'))
    expect(onReconnect).toHaveBeenCalledTimes(1)
  })

  it('should wait half a minute at most', () => {
    open()
    for (let drop = 0; drop < 10; drop++) {
      FakeSocket.opened.at(-1)?.drop()
      jest.advanceTimersByTime(30_000)
      expect(FakeSocket.opened).toHaveLength(drop + 2)
    }
  })

  it('should stay closed once it is stopped', () => {
    const stop = open()
    stop()
    expect(FakeSocket.opened[0].closed).toBe(true)

    open()
    FakeSocket.opened[1].drop()
    jest.advanceTimersByTime(60_000)
    expect(FakeSocket.opened).toHaveLength(3)
  })
})
