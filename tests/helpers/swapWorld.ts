import {
  canCancel,
  createSwap,
  isFinished,
  type Swap,
  type SwapInvoice,
  type SwapSource,
  type SwapTarget
} from '@/machines/swap'
import { createSwapEngine } from '@/swaps/engine'
import type { SwapAccount, SwapWallet } from '@/swaps/types'

/**
 * Simulated Bark, LNbits and bitcoin network, to run the real swap engine
 * through crashes, lost connections and strange deposits. Everything depends
 * on the seed, so a failure can be repeated.
 */

const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE

const MIN_BOARD = 50_000
const MAX_VTXO = 1_000_000
const MINER_FEE = 300
const ROUTING_FEE = 5

/** Chance of each problem, for every call */
const CHAOS = {
  offline: 0.06,
  lostAnswer: 0.06,
  hang: 0.02,
  kill: 0.03,
  /** Sats from before the swap that arrive now */
  stray: 0.02,
  /** A request that gets there some seconds later */
  slow: 0.3,
  /** The user changes the swap while the call is on its way */
  user: 0.01
}
const CALM: typeof CHAOS = {
  offline: 0,
  lostAnswer: 0,
  hang: 0,
  kill: 0,
  stray: 0,
  slow: 0,
  user: 0
}

const CHAOS_STEPS = 60
/** Some of who signed out during the chaos sign in this long after it */
const SIGNED_OUT_STEPS = 30
const MAX_STEPS = 600
/** Shorter than the real ones, to need less steps */
const BOARD_TIME = 10 * MINUTE
const MAX_CONFIRMATION_TIME = 8 * MINUTE

type Options = {
  seed: number
  source: SwapSource
  /** What would happen without asking how a payment ended */
  forgetsPayments?: boolean
}

type Payout = { to: string; sats: number; proof: string }

function createRandom(seed: number) {
  let state = seed
  function next() {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
  return {
    chance: (probability: number) => next() < probability,
    between: (min: number, max: number) =>
      Math.floor(min + next() * (max - min + 1)),
    pick: <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!
  }
}

function sum(items: { sats: number }[]) {
  return items.reduce((total, { sats }) => total + sats, 0)
}

function getSendFee(sats: number) {
  return Math.ceil(sats * 0.003) + 1
}

function never<T>() {
  return new Promise<T>(() => {})
}

/** Lets every promise that can continue do it */
function flush() {
  return new Promise<void>((resolve) => {
    setImmediate(resolve)
  })
}

async function simulateSwap({ seed, source, forgetsPayments }: Options) {
  const random = createRandom(seed)
  const log: string[] = []
  let time = 1_800_000_000_000
  let chaos: typeof CHAOS = CHAOS
  let isKilled = false
  let ids = 0
  const createId = (name: string) => `${name}-${++ids}`

  // What is on the disk of the phone
  const disk: { swap: Swap | null } = { swap: null }
  const phone = { held: 0, renewing: 0, renewedAt: 0 }
  const receives = new Map<
    string,
    {
      sats: number
      state: 'waiting' | 'claiming' | 'settled'
      /** The payment is on its way, and gets to the server then */
      arrivesAt: number
    }
  >()
  const lightningSends = new Map<
    string,
    { sats: number; fee: number; state: 'pending' | 'paid' | 'none' }
  >()
  const onchainSends: {
    to: string
    sats: number
    fee: number
    at: number
    txid: string
    state: 'pending' | 'paid'
  }[] = []
  const boards: {
    vtxoId: string
    txid: string
    sats: number
    at: number
    state: 'pending' | 'ready' | 'spent' | 'missing'
  }[] = []

  // The bitcoin network
  let coins: { sats: number; confirmedAt: number }[] = []
  let feeRateFactor = 1

  // LNbits. Some accounts can pay for the swap, but not twice
  const asked = random.between(60_000, 900_000)
  const balanceBefore = random.chance(0.6) ? asked + 1000 : 5_000_000
  const account = { balance: balanceBefore, isSignedIn: true }
  const payments = new Map<
    string,
    { sats: number; state: 'pending' | 'success' | 'failed' }
  >()
  const invoices = new Map<string, { sats: number }>()
  let answers: { hash: string; resolve: () => void }[] = []
  let slowRequests: { at: number; resolve: () => void }[] = []
  const comesBack = random.chance(0.5)

  // To check that nothing got lost
  const payouts: Payout[] = []
  let deposited = 0
  let fees = 0

  /** Something that goes through the network, with everything that can fail */
  async function call<T>(name: string, effect: () => T): Promise<T> {
    if (isKilled) return never()
    if (random.chance(chaos.offline)) {
      log.push(`${name}: offline`)
      throw new Error('No connection')
    }
    const result = effect()
    if (random.chance(chaos.user)) decide()
    log.push(`${name}: ${JSON.stringify(result)}`)
    if (random.chance(chaos.kill)) {
      log.push('app killed')
      isKilled = true
      return never()
    }
    if (random.chance(chaos.hang)) {
      log.push(`${name}: hangs`)
      return never()
    }
    if (random.chance(chaos.lostAnswer)) {
      log.push(`${name}: answer lost`)
      throw new Error('No connection')
    }
    return result
  }

  function endPayment(hash: string, state: 'success' | 'failed') {
    const payment = payments.get(hash)
    if (payment?.state !== 'pending') return
    payment.state = state
    if (state === 'failed') account.balance += payment.sats + ROUTING_FEE
    else fees += ROUTING_FEE
    for (const answer of answers) if (answer.hash === hash) answer.resolve()
    answers = answers.filter((answer) => answer.hash !== hash)
  }

  function settleReceive(hash: string) {
    const receive = receives.get(hash)
    if (receive?.state !== 'claiming') return
    receive.state = 'settled'
    phone.held += receive.sats
    endPayment(hash, 'success')
  }

  function endLightningSend(hash: string, isPaid: boolean) {
    const send = lightningSends.get(hash)
    if (send?.state !== 'pending') return
    send.state = isPaid ? 'paid' : 'none'
    if (!isPaid) {
      phone.held += send.sats + send.fee
      return
    }
    fees += send.fee
    account.balance += send.sats
    payouts.push({ to: 'wallet', sats: send.sats, proof: `preimage-${hash}` })
  }

  function getLightningState(hash: string) {
    const state = lightningSends.get(hash)?.state ?? 'none'
    return state === 'paid'
      ? { state, proof: `preimage-${hash}` }
      : ({ state } as const)
  }

  function getOnchainFee() {
    return MINER_FEE * feeRateFactor + Math.ceil(phone.held * 0.002)
  }

  function endOnchainSend(send: (typeof onchainSends)[number]) {
    if (send.state === 'paid') return
    send.state = 'paid'
    fees += send.fee
    payouts.push({ to: send.to, sats: send.sats, proof: send.txid })
  }

  /** Everything that happens by itself while time goes by */
  function advance(milliseconds: number) {
    time += milliseconds

    for (const { at, resolve } of slowRequests) if (at <= time) resolve()
    slowRequests = slowRequests.filter(({ at }) => at > time)
    for (const [hash, receive] of receives) {
      if (receive.state === 'waiting' && time >= receive.arrivesAt)
        receive.state = 'claiming'
      // The server gives the payment back when nobody claims it
      if (receive.state === 'claiming' && time - receive.arrivesAt > 3 * HOUR) {
        receives.delete(hash)
        endPayment(hash, 'failed')
      }
    }
    for (const hash of lightningSends.keys())
      if (random.chance(0.4)) endLightningSend(hash, random.chance(0.7))
    for (const board of boards) {
      if (board.state === 'pending' && time - board.at > BOARD_TIME) {
        board.state = 'ready'
        phone.held += board.sats
      }
      // Renewed by the server, with the app closed
      if (board.state === 'ready' && time - board.at > 48 * HOUR)
        board.state = 'spent'
    }
    if (phone.renewing > 0 && time > phone.renewedAt) {
      phone.held += phone.renewing
      phone.renewing = 0
    }
    if (random.chance(0.05)) feeRateFactor = random.pick([1, 1, 1, 8])
    if (random.chance(chaos.stray)) {
      const sats = random.between(1000, 100_000)
      phone.held += sats
      deposited += sats
    }
  }

  const wallet: SwapWallet = {
    sync: () =>
      call('sync', () => {
        for (const send of onchainSends)
          if (random.chance(0.5)) endOnchainSend(send)
        // The wallet also claims by itself, and then forgets the invoice
        for (const [hash, { state }] of receives)
          if (state === 'claiming' && random.chance(0.3)) {
            settleReceive(hash)
            receives.delete(hash)
          }
        if (!phone.renewing && phone.held > 1000 && random.chance(0.03)) {
          phone.renewing = phone.held
          phone.held = 0
          phone.renewedAt = time + 10 * MINUTE
        }
      }),
    getBalance: () =>
      call('getBalance', () => ({
        held: phone.held,
        renewing: phone.renewing
      })),
    getLimits: () =>
      call('getLimits', () => ({ minBoard: MIN_BOARD, maxVtxo: MAX_VTXO })),
    getFeeRate: () => call('getFeeRate', () => 2 * feeRateFactor),

    createInvoice: async (sats, expirySeconds) => {
      const paymentHash = createId('receive')
      receives.set(paymentHash, { sats, state: 'waiting', arrivesAt: Infinity })
      return {
        bolt11: paymentHash,
        paymentHash,
        expiresAt: time + expirySeconds * SECOND
      }
    },
    claim: (hash) =>
      call('claim', () => {
        const receive = receives.get(hash)
        if (!receive) return 'unknown'
        if (random.chance(0.6)) settleReceive(hash)
        return receive.state
      }),

    createDepositAddress: async () => createId('address'),
    getDeposit: () =>
      call('getDeposit', () => ({
        confirmed: sum(coins.filter(({ confirmedAt }) => confirmedAt <= time)),
        pending: sum(coins.filter(({ confirmedAt }) => confirmedAt > time))
      })),
    board: (max) =>
      call('board', () => {
        const total = sum(
          coins.filter(({ confirmedAt }) => confirmedAt <= time)
        )
        const sats = max ?? total - MINER_FEE
        if (sats < MIN_BOARD)
          throw new Error(
            `board amount of ${(sats / 1e8).toFixed(8)} BTC is less than minimum board amount required by server (0.00050000 BTC)`
          )
        const change = total - sats - MINER_FEE
        if (change < 0) throw new Error('Insufficient funds')

        const board = { vtxoId: createId('vtxo'), txid: createId('tx'), sats }
        // Its coins were spent by a transaction that confirmed first, for
        // example one that pays them back to the same address
        const isLost = random.chance(0.05)
        boards.push({
          ...board,
          at: time,
          state: isLost ? 'missing' : 'pending'
        })
        if (!isLost) {
          coins = coins.filter(({ confirmedAt }) => confirmedAt > time)
          if (change > 0) coins.push({ sats: change, confirmedAt: time })
          fees += MINER_FEE
        }
        return board
      }),
    findBoard: (since) =>
      call('findBoard', () => {
        const board = boards.findLast(({ at }) => at >= since)
        if (!board) return null
        return { vtxoId: board.vtxoId, txid: board.txid, sats: board.sats }
      }),
    getBoardState: (vtxoId) =>
      call(
        'getBoardState',
        () =>
          boards.find((board) => board.vtxoId === vtxoId)?.state ?? 'missing'
      ),

    getMaxLightningSend: (held) =>
      call('getMaxLightningSend', () => {
        let sats = Math.floor(held / 1.003)
        while (sats > 0 && sats + getSendFee(sats) > held) sats--
        return sats
      }),
    payInvoice: (hash) =>
      call('payInvoice', () => {
        const invoice = invoices.get(hash)
        if (!invoice) throw new Error('Unknown invoice')
        const known = lightningSends.get(hash)
        if (known && known.state !== 'none')
          throw new Error('This invoice was already paid')
        const fee = getSendFee(invoice.sats)
        if (invoice.sats + fee > phone.held)
          throw new Error('Insufficient funds')

        phone.held -= invoice.sats + fee
        lightningSends.set(hash, { sats: invoice.sats, fee, state: 'pending' })
        if (random.chance(0.7)) endLightningSend(hash, random.chance(0.8))
        return getLightningState(hash)
      }),
    getLightningSend: (hash) =>
      call('getLightningSend', () =>
        forgetsPayments ? { state: 'none' } : getLightningState(hash)
      ),

    quoteOnchainSend: () =>
      call('quoteOnchainSend', () => {
        const fee = getOnchainFee()
        return { sats: Math.max(0, phone.held - fee), fee }
      }),
    sendOnchain: (to) =>
      call('sendOnchain', () => {
        const fee = getOnchainFee()
        if (phone.held <= fee) throw new Error('Insufficient funds')
        if (random.chance(0.1)) throw new Error('The server is busy')
        const send: (typeof onchainSends)[number] = {
          to,
          fee,
          sats: phone.held - fee,
          at: time,
          txid: createId('tx'),
          state: 'pending'
        }
        phone.held = 0
        onchainSends.push(send)
        if (random.chance(0.8)) endOnchainSend(send)
        return send.txid
      }),
    findOnchainSend: (to, since) =>
      call('findOnchainSend', () => {
        const send = onchainSends.findLast(
          (candidate) => candidate.to === to && candidate.at >= since
        )
        if (!send || forgetsPayments) return null
        return send.state === 'paid'
          ? { state: 'paid', proof: send.txid }
          : { state: 'pending' }
      })
  }

  function requestPayment({ paymentHash: hash, expiresAt }: SwapInvoice) {
    return call('pay', () => {
      const receive = receives.get(hash)
      const sats = receive?.sats ?? 0
      // LNbits looks at the balance before it looks for an earlier request
      if (account.balance < sats + ROUTING_FEE) return 'balance'
      if (payments.has(hash)) return 'unknown'
      payments.set(hash, { sats, state: 'pending' })
      account.balance -= sats + ROUTING_FEE
      if (time > expiresAt || !receive || random.chance(0.1)) {
        endPayment(hash, 'failed')
        return 'noRoute'
      }
      receive.arrivesAt = time + random.between(0, 60) * SECOND
      return 'accepted'
    })
  }

  /** Sometimes the phone gives up on a request that gets there later */
  async function travel(request: () => Promise<unknown>) {
    if (!random.chance(chaos.slow)) return
    const at = time + random.between(1, 20) * SECOND
    const arrival = new Promise<void>((resolve) => {
      slowRequests.push({ at, resolve })
    })
    log.push('pay: slow')
    if (random.chance(0.5)) return arrival
    arrival.then(request).catch(() => {})
    throw new Error('No connection')
  }

  const lnbits: SwapAccount = {
    pay: async (invoice) => {
      const { paymentHash: hash } = invoice
      await travel(() => requestPayment(invoice))
      const answer = await requestPayment(invoice)
      if (answer === 'unknown') return { type: 'unknown' }
      if (answer !== 'accepted') return { type: 'refused', failure: answer }
      // LNbits does not answer until the swap wallet takes the sats
      if (payments.get(hash)?.state === 'pending')
        await new Promise<void>((resolve) => {
          answers.push({ hash, resolve })
        })
      return payments.get(hash)?.state === 'success'
        ? { type: 'accepted' }
        : { type: 'refused', failure: 'noRoute' }
    },
    getPaymentState: (hash) =>
      call('getPaymentState', () => payments.get(hash)?.state ?? null),
    createInvoice: (sats) =>
      call('createInvoice', () => {
        if (random.chance(0.02)) return null
        const paymentHash = createId('invoice')
        invoices.set(paymentHash, { sats })
        return { bolt11: paymentHash, paymentHash, expiresAt: time + HOUR }
      })
  }

  function deposit(sats: number) {
    const confirmedAt = time + random.between(MINUTE, MAX_CONFIRMATION_TIME)
    coins.push({ sats, confirmedAt })
    deposited += sats
  }

  /** People do not always send what they were asked for */
  function makeDeposits() {
    switch (random.pick(['exact', 'small', 'pieces', 'large', 'edge'])) {
      case 'exact':
        return deposit(asked)
      case 'small':
        return deposit(random.between(1000, MIN_BOARD - 1))
      case 'large':
        return deposit(random.between(MAX_VTXO + 1, MAX_VTXO * 2))
      case 'pieces':
        deposit(Math.floor(asked / 2))
        return deposit(Math.ceil(asked / 2))
      // Enough until the miners take their part
      case 'edge':
        return deposit(MIN_BOARD + random.between(0, MINER_FEE))
    }
  }

  const timers: { at: number; resolve: () => void }[] = []

  function startApp() {
    isKilled = false
    return createSwapEngine({
      wallet,
      getAccount: () => (account.isSignedIn ? lnbits : null),
      load: () => disk.swap,
      save: (swap) => {
        if (swap.stage !== disk.swap?.stage) log.push(`stage: ${swap.stage}`)
        disk.swap = swap
      },
      now: () => time,
      sleep: (milliseconds) =>
        new Promise((resolve) => {
          timers.push({ at: time + milliseconds, resolve })
        })
    })
  }

  /** One step of the engine. `null` when the app was killed */
  async function runStep(engine: ReturnType<typeof startApp>) {
    const result: { delay?: number | null } = {}
    engine.step().then(
      (delay) => {
        result.delay = delay
      },
      (error: Error) => {
        log.push(`failed: ${error.message}`)
        result.delay = 3 * SECOND
      }
    )
    await flush()
    // Both change while the engine works
    // oxlint-disable-next-line no-unmodified-loop-condition
    while (result.delay === undefined && !isKilled) {
      const [timer] = timers.sort((a, b) => a.at - b.at)
      if (!timer) throw new Error(`Seed ${seed}: the engine waits forever`)
      timers.splice(timers.indexOf(timer), 1)
      advance(Math.max(0, timer.at - time))
      timer.resolve()
      // oxlint-disable-next-line no-await-in-loop
      await flush()
    }
    timers.length = 0
    return isKilled || result.delay === undefined ? null : result
  }

  /** Does nothing while the sats are moving */
  function decide() {
    const { swap } = disk
    if (!swap || !canCancel(swap)) return
    const target: SwapTarget = random.chance(0.5)
      ? { type: 'wallet' }
      : { type: 'address', address: createId('address') }
    const event = random.pick([
      { type: 'RETRIED' },
      { type: 'RETRIED' },
      {
        type: 'REDIRECTED',
        target,
        accountId: 'account',
        walletId: 'wallet'
      },
      { type: 'CANCELLED', at: time }
    ] as const)
    log.push(`user: ${event.type}`)
    engine.dispatch(swap.id, event)
  }

  // Sats that an earlier swap left behind
  const [min, chance] = source === 'phone' ? [5000, 1] : [1, 0.3]
  const heldBefore = random.chance(chance) ? random.between(min, 200_000) : 0
  phone.held = heldBefore

  const isToWallet =
    source === 'deposit' || (source === 'phone' && random.chance(0.5))

  disk.swap = createSwap({
    id: `swap-${seed}`,
    accountId: 'account',
    walletId: 'wallet',
    source,
    target: isToWallet
      ? { type: 'wallet' }
      : { type: 'address', address: createId('address') },
    sats: source === 'phone' ? heldBefore : asked,
    maxFeeRate: 0.02,
    createdAt: time,
    heldBefore,
    ...(source === 'wallet' && {
      invoice: await wallet.createInvoice(asked, 1800)
    }),
    ...(source === 'deposit' && {
      depositAddress: await wallet.createDepositAddress()
    })
  })
  if (source === 'deposit') makeDeposits()

  let engine = startApp()
  for (let steps = 0; steps < MAX_STEPS; steps++) {
    if (steps === CHAOS_STEPS) {
      // From here on everything works, so every swap has to come to an end
      chaos = CALM
      engine = startApp()
    }
    if (steps < CHAOS_STEPS && random.chance(0.03)) {
      account.isSignedIn = !account.isSignedIn
      log.push(`signed ${account.isSignedIn ? 'in' : 'out'}`)
    }
    if (steps === CHAOS_STEPS + SIGNED_OUT_STEPS && comesBack)
      account.isSignedIn = true

    // oxlint-disable-next-line no-await-in-loop
    const result = await runStep(engine)
    const { swap } = disk
    if (isFinished(swap)) break

    const pauses = [5 * SECOND, MINUTE, HOUR, 5 * HOUR, 80 * HOUR]
    if (!result) {
      advance(random.pick(pauses))
      engine = startApp()
    } else if (swap.problem) decide()
    else if (!account.isSignedIn) {
      // The app is only opened from time to time. The sats that wait there for
      // the account can go somewhere else.
      if (swap.stage === 'sending' && random.chance(0.2)) decide()
      advance(random.pick(pauses))
    } else advance(result.delay ?? 0)

    // Adds what the app asks for, sooner or later
    const missing = swap.stage === 'depositing' ? swap.deposit?.missing : 0
    if (missing && random.chance(0.05)) deposit(missing)
  }

  // What is still on its way arrives
  for (const send of onchainSends) endOnchainSend(send)
  for (const hash of lightningSends.keys()) endLightningSend(hash, true)

  return {
    log,
    swap: disk.swap,
    payouts,
    accountLost: balanceBefore - account.balance,
    satsBefore: balanceBefore + heldBefore + deposited,
    satsAfter:
      account.balance +
      phone.held +
      phone.renewing +
      sum(coins) +
      sum(boards.filter(({ state }) => state === 'pending')) +
      sum(payouts.filter(({ to }) => to !== 'wallet')) +
      [...payments.values()]
        .filter(({ state }) => state === 'pending')
        .reduce((total, { sats }) => total + sats + ROUTING_FEE, 0) +
      fees
  }
}

export type Simulation = Awaited<ReturnType<typeof simulateSwap>>
export { simulateSwap }
