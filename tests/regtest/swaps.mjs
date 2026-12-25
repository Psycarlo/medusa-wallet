/**
 * Real swaps on the regtest network, with the app closed or the server lost at
 * the worst moments. See docs/swap-tests.md for what has to run before it.
 *
 *   node tests/regtest/swaps.mjs           all of them, about 25 minutes
 *   node tests/regtest/swaps.mjs board     only the ones with that in the name
 */
import { setTimeout as wait } from 'node:timers/promises'

import {
  clearLog,
  FREEZE_CODE,
  isFrozen,
  killApp,
  openApp,
  runInApp
} from './app.mjs'
import {
  createAddress,
  fund,
  getReceived,
  mine,
  pauseServer,
  resumeServer
} from './stack.mjs'

const POLL = 2500
/** Looks until a swap has to be over */
const MAX_LOOKS = 120
/** Looks until LNbits agrees with what happened */
const SETTLE_LOOKS = 12
/** A block every few looks, slower than what the servers need to follow */
const LOOKS_PER_BLOCK = 4
const MAX_BLOCKS = 9
const START_TIME = 20_000
const LOST_TIME = 45_000

/**
 * `kill` closes the app `before` a call goes out, or `after` it came back but
 * before the app could write it down.
 */
const SCENARIOS = [
  { name: 'to on-chain', source: 'wallet', sats: 100_000 },
  { name: 'to Lightning', source: 'deposit', sats: 60_000 },
  ...['pay', 'sendOnchain'].flatMap((call) =>
    ['before', 'after'].map((when) => ({
      name: `to on-chain, killed ${when} ${call}`,
      source: 'wallet',
      sats: 50_000,
      kill: { call, when }
    }))
  ),
  ...['board', 'payInvoice'].flatMap((call) =>
    ['before', 'after'].map((when) => ({
      name: `to Lightning, killed ${when} ${call}`,
      source: 'deposit',
      sats: 60_000,
      kill: { call, when }
    }))
  ),
  {
    name: 'to on-chain, server lost',
    source: 'wallet',
    sats: 30_000,
    loseServer: true
  },
  {
    name: 'to Lightning, deposit too small and topped up',
    source: 'deposit',
    sats: 60_000,
    deposits: [20_000, 40_000]
  }
]

/** The newest swap, the sats on the phone and the ones of LNbits */
function getState() {
  return runInApp(`
    const { useSwapsStore } = load('store/swaps.ts')
    const { queryClient } = load('api/queryClient.ts')
    const { held, renewing } = await load('swaps/wallet.ts').swapWallet.getBalance()
    await queryClient.refetchQueries({ queryKey: ['user'] })
    const user = queryClient.getQueryData(['user'])
    return {
      swap: useSwapsStore.getState().swaps[0],
      phone: held + renewing,
      lnbits: user?.wallets[0].balance
    }`)
}

function startSwap({ source, sats, kill }, address) {
  const target = address ? { type: 'address', address } : { type: 'wallet' }
  return runInApp(`
    const { swapWallet } = load('swaps/wallet.ts')
    const lnbits = load('api/lnbits.ts').default
    const { useSettingsStore } = load('store/settings.ts')
    const user = load('api/queryClient.ts').queryClient.getQueryData(['user'])
    const kill = ${JSON.stringify(kill ?? null)}
    if (kill) {
      const freeze = ${FREEZE_CODE}
      const pause = () => new Promise((resolve) => { setTimeout(resolve, 1500) })
      const isPay = kill.call === 'pay'
      const [owner, name] = isPay ? [lnbits, 'payInvoice'] : [swapWallet, kill.call]
      const original = owner[name]
      owner[name] = async (...args) => {
        if (kill.when === 'before') {
          await pause()
          freeze()
        }
        const call = original(...args)
        // LNbits answers when the payment ends: it is enough that it was asked
        await (isPay ? pause() : call)
        freeze()
        return call
      }
    }
    return load('swaps/index.ts').startSwap({
      source: '${source}',
      target: ${JSON.stringify(target)},
      sats: ${sats},
      accountId: load('utils/wallet.ts').getAccountId(user, useSettingsStore.getState().lnbitsUrl),
      walletId: user.wallets[0].id,
      maxFeeRate: 0.2
    })`)
}

function check(name, value, expected) {
  if (value !== expected)
    throw new Error(`${name} is ${value}, it should be ${expected}`)
}

/** Paid once, and nothing is missing */
function checkSats({ source, sats }, address, before, after) {
  const { stage, funded, payout, board } = after.swap
  check('The stage', stage, 'done')
  check('What was sent and its fee', payout.sats + payout.fee, funded)
  check('What stays on the phone', after.phone, 0)
  if (source === 'wallet') {
    check('What the address got', getReceived(address), payout.sats)
    check('What LNbits paid', before.lnbits - after.lnbits, sats)
    check('What arrived on the phone', funded, before.phone + sats)
  } else {
    check('What LNbits got', after.lnbits - before.lnbits, payout.sats)
    check('The deposit', board.total, sats)
    check('What was boarded', board.sent.sats, funded - before.phone)
  }
}

/** LNbits can be some moments behind, and keeps sats for the fee until then */
async function checkSettled(scenario, address, before) {
  for (let look = 1; ; look++) {
    await wait(POLL)
    try {
      checkSats(scenario, address, before, await getState())
      return
    } catch (error) {
      if (look === SETTLE_LOOKS) throw error
    }
  }
}

async function runScenario(scenario) {
  const { source, sats, kill, loseServer, deposits = [sats] } = scenario
  const before = await getState()
  if (before.phone > 0) throw new Error('Move the sats of the phone first')

  clearLog()
  const address = source === 'wallet' ? createAddress() : undefined
  const { id, depositAddress } = await startSwap(scenario, address)
  const waiting = source === 'deposit' ? [...deposits] : []
  let blocks = 0
  let isKilled = false

  if (loseServer) {
    pauseServer()
    await wait(LOST_TIME)
    resumeServer()
  }

  for (let look = 0; look < MAX_LOOKS; look++) {
    await wait(POLL)
    if (look % LOOKS_PER_BLOCK === 0) {
      const deposit = waiting.shift()
      if (deposit) fund(depositAddress, deposit)
      else if (source === 'deposit' && blocks < MAX_BLOCKS) {
        mine()
        blocks++
      }
    }

    if (kill && !isKilled) {
      if (!isFrozen()) continue
      killApp()
      isKilled = true
      openApp()
      await wait(START_TIME)
    }
    // It takes a while to open
    const state = await getState().catch(() => null)
    if (state?.swap?.id !== id || state.swap.stage !== 'done') continue
    await checkSettled(scenario, address, before)
    return
  }
  const { swap } = await getState()
  throw new Error(`It did not finish: ${JSON.stringify(swap)}`)
}

const [filter = ''] = process.argv.slice(2)
let failed = 0
for (const scenario of SCENARIOS) {
  if (!scenario.name.includes(filter)) continue
  const start = Date.now()
  try {
    await runScenario(scenario)
    const seconds = Math.round((Date.now() - start) / 1000)
    console.log(`ok      ${scenario.name} (${seconds} s)`)
  } catch (error) {
    failed++
    console.log(`FAILED  ${scenario.name}: ${error.message}`)
    // What comes next would start from an unknown place
    break
  }
}
process.exit(failed > 0 ? 1 : 0)
