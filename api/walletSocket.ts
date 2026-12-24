import { WalletMessageSchema } from '@/schemas/lnbits'
import type { PaymentState } from '@/types/transaction'
import parse from '@/utils/parse'

const FIRST_RETRY = 1000
const LAST_RETRY = 30_000

type PaymentUpdate = {
  paymentHash: string
  type: 'in' | 'out'
  sats: number
  state: PaymentState
}

type WalletSocketHandlers = {
  onPayment: (payment: PaymentUpdate) => void
  /** Connected again after a drop: something may have been missed */
  onReconnect: () => void
}

function readUpdate(data: unknown): PaymentUpdate | null {
  if (typeof data !== 'string') return null
  try {
    const { payment } = WalletMessageSchema.parse(JSON.parse(data))
    return {
      paymentHash: payment.payment_hash,
      type: payment.amount > 0 ? 'in' : 'out',
      sats: Math.abs(payment.amount) / 1000,
      state: parse.toPaymentState(payment.status)
    }
  } catch {
    // The same socket carries messages of the server extensions
    return null
  }
}

/**
 * Listens to the payments of a wallet until the returned function is called.
 * Comes back by itself after a drop, waiting longer each time.
 */
function openWalletSocket(
  url: string,
  { onPayment, onReconnect }: WalletSocketHandlers
) {
  let socket: WebSocket | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let retryDelay = FIRST_RETRY
  let dropped = false
  let stopped = false

  function connect() {
    timer = null
    socket = new WebSocket(url)

    socket.addEventListener('open', () => {
      retryDelay = FIRST_RETRY
      if (dropped) onReconnect()
      dropped = false
    })

    socket.addEventListener('message', ({ data }) => {
      const update = readUpdate(data)
      if (update) onPayment(update)
    })

    // Errors always end in a close
    socket.addEventListener('close', () => {
      if (stopped) return
      dropped = true
      timer = setTimeout(connect, retryDelay)
      retryDelay = Math.min(retryDelay * 2, LAST_RETRY)
    })
  }

  connect()

  return () => {
    stopped = true
    if (timer) clearTimeout(timer)
    socket?.close()
  }
}

export type { PaymentUpdate }
export { openWalletSocket }
