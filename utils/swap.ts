import { ARK_SERVER, BLOCK_MINUTES } from '@/config/swaps'
import type { TranslationKey } from '@/locales'
import {
  getDepositSats,
  isDepositEnough,
  type Swap,
  type SwapFailure,
  type SwapSource,
  type SwapStage
} from '@/machines/swap'

const MINUTE = 60 * 1000
const DAY = 24 * 60 * MINUTE

type SwapStep = {
  key: TranslationKey
  /** Stages of the swap in which it is happening */
  stages: SwapStage[]
}

const PAY_STEPS: Record<SwapSource, SwapStep[]> = {
  wallet: [
    { key: 'swap.steps.pay', stages: ['created', 'paying'] },
    { key: 'swap.steps.claim', stages: ['claiming'] }
  ],
  deposit: [
    { key: 'swap.steps.deposit', stages: ['depositing'] },
    { key: 'swap.steps.confirm', stages: ['boarding'] }
  ],
  phone: []
}

/** What the user sees of the swap, and which step is happening now */
function getSwapSteps({ source, target, stage }: Swap) {
  const steps: SwapStep[] = [
    ...PAY_STEPS[source],
    {
      key:
        target.type === 'address'
          ? 'swap.steps.sendToAddress'
          : 'swap.steps.sendToWallet',
      stages: ['sending']
    }
  ]
  return {
    steps: steps.map(({ key }) => key),
    current: steps.findIndex(({ stages }) => stages.includes(stage))
  }
}

const FAILURES: Record<SwapFailure, TranslationKey> = {
  balance: 'swap.failures.balance',
  noRoute: 'swap.failures.noRoute',
  refused: 'swap.failures.refused',
  expired: 'swap.failures.expired'
}

/** Why the swap ended without moving anything */
function getCancelReason(swap: Swap): TranslationKey {
  if (swap.failure) return FAILURES[swap.failure]
  if (swap.funded !== null) return 'swap.failures.kept'
  // Only deposits can be cancelled before there are sats on the phone
  return getDepositSats(swap) > 0
    ? 'swap.failures.arrived'
    : 'swap.failures.cancelledDeposit'
}

/**
 * When the app has to be open again for a deposit to finish, in Unix
 * milliseconds. A day before its sats can be lost, because blocks do not
 * always take the same.
 */
function getReturnDeadline({ board }: Swap) {
  if (!board) return null
  const lifetime = ARK_SERVER.boardLifetime * BLOCK_MINUTES * MINUTE
  return board.startedAt + lifetime - DAY
}

/** One line about the swap, for lists */
function getSwapStatus(swap: Swap): TranslationKey {
  if (swap.problem) return 'swap.status.problem'
  if (swap.stage === 'done') return 'swap.status.done'
  if (swap.stage === 'cancelled') return 'swap.status.cancelled'
  if (swap.stage === 'depositing' && isDepositEnough(swap))
    return 'swap.steps.confirm'
  const { steps, current } = getSwapSteps(swap)
  return steps[current] ?? 'swap.status.running'
}

function getSwapTitle({ target }: Swap): TranslationKey {
  return target.type === 'address' ? 'swap.toOnchain' : 'swap.toLightning'
}

export {
  getCancelReason,
  getReturnDeadline,
  getSwapStatus,
  getSwapSteps,
  getSwapTitle
}
