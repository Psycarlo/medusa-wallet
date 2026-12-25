import { z } from 'zod'

import { ARK_SERVER } from '@/config/swaps'

import { request } from './http'

/** Blocks until confirmation. Bark uses 3, the others are for quiet networks */
const FEE_TARGETS = ['3', '2', '4', '1', '5', '6', '10', '12', '25']

const FeeEstimatesSchema = z.record(z.string(), z.number())

const TransactionStatusSchema = z.object({
  confirmed: z.boolean(),
  block_height: z.number().nullish()
})

/** Fee rate of Bark for its transactions, in sat/vB. `null` when unknown */
async function getFeeRate() {
  const estimates = await request(`${ARK_SERVER.esplora}/fee-estimates`, {
    schema: FeeEstimatesSchema
  })
  const feeRate = FEE_TARGETS.map((target) => estimates[target] ?? 0).find(
    (estimate) => estimate > 0
  )
  // Bark rounds it up to whole sats per kWU
  return feeRate ? Math.ceil(feeRate * 250) / 250 : null
}

/** Blocks since a transaction, 0 while it is not in one */
async function getConfirmations(txid: string) {
  const { block_height: height } = await request(
    `${ARK_SERVER.esplora}/tx/${txid}/status`,
    { schema: TransactionStatusSchema }
  )
  if (!height) return 0
  const tip = await request(`${ARK_SERVER.esplora}/blocks/tip/height`, {
    schema: z.number()
  })
  return Math.max(0, tip - height + 1)
}

export default { getConfirmations, getFeeRate }
