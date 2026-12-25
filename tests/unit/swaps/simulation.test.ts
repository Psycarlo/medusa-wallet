import { isFinished, type SwapSource } from '@/machines/swap'
import { type Simulation, simulateSwap } from '@/tests/helpers/swapWorld'

/** From each source, so 2,400 swaps in total */
const RUNS = 800
/** Enough to notice an engine that pays twice */
const FORGETFUL_RUNS = 80
const SOURCES: SwapSource[] = ['wallet', 'deposit', 'phone']

/** What must be true after every swap, whatever happened during it */
function findViolation({
  swap,
  payouts,
  accountLost,
  satsBefore,
  satsAfter
}: Simulation) {
  const [payout] = payouts

  if (satsBefore !== satsAfter)
    return `sats do not add up: ${satsBefore} before, ${satsAfter} after`
  if (payouts.length > 1) return 'paid more than once'
  if (!isFinished(swap)) return `it never ends (${swap.stage})`

  if (swap.stage === 'done') {
    if (!payout) return 'says it is done, nothing was paid'
    if (payout.sats !== swap.payout?.sats) return 'shows another amount'
    if (payout.proof !== swap.payout.proof) return 'shows another proof'
    if (swap.target.type === 'address' && payout.to !== swap.target.address)
      return 'paid to another address'
  }
  if (swap.stage === 'cancelled' && payout)
    return 'says it was cancelled, something was paid'
  if (swap.failure && accountLost > 0)
    return 'says it was not paid, the wallet lost sats'
  return null
}

async function simulate(
  source: SwapSource,
  runs: number,
  forgetsPayments = false
) {
  const violations: string[] = []
  let done = 0
  for (let run = 0; run < runs; run++) {
    const seed = run * SOURCES.length + SOURCES.indexOf(source)
    // oxlint-disable-next-line no-await-in-loop
    const result = await simulateSwap({ seed, source, forgetsPayments })
    const violation = findViolation(result)
    if (violation) violations.push(`seed ${seed}: ${violation}`)
    if (result.swap.stage === 'done') done++
  }
  return { violations, done }
}

describe.each(SOURCES)('swaps from %s, with everything failing', (source) => {
  it('should never lose, repeat or make up a payment', async () => {
    const { violations, done } = await simulate(source, RUNS)
    expect(violations).toEqual([])
    // The others are cancelled: LNbits could not pay, or the user gave up
    expect(done).toBeGreaterThan(RUNS / 2)
  }, 60_000)

  it('should notice an engine that does not ask how a payment ended', async () => {
    const { violations } = await simulate(source, FORGETFUL_RUNS, true)
    expect(violations).not.toEqual([])
  }, 60_000)
})
