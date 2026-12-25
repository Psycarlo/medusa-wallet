type ReceivedPayment = {
  sats: number
  /** Key of the wallet that got it */
  inkey: string
}

/** Resolves with `true` when it shows the payment */
type ReceivedListener = (payment: ReceivedPayment) => boolean

const listeners = new Set<ReceivedListener>()

/** For a screen that waits for a payment without knowing which one */
function listenToReceived(listener: ReceivedListener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** `true` when a screen showed it, so nobody else has to */
function announceReceived(payment: ReceivedPayment) {
  return [...listeners].some((listener) => listener(payment))
}

export type { ReceivedPayment }
export { announceReceived, listenToReceived }
