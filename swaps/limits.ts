/**
 * Limits of the Ark server and what it takes to be inside of them.
 *
 * Ported from Swaptopia (MIT, Copyright (c) 2026 grubles), see
 * `swaps/LICENSE-swaptopia`.
 */
const SATS_IN_BTC = 100_000_000

/** Size of the boarding transaction with one input, in vbytes */
const BOARD_VBYTES = 115
/** Every other input: deposits that arrive in pieces, or a top up */
const BOARD_INPUT_VBYTES = 58
/** Inputs that the smallest deposit leaves room for */
const BOARD_INPUTS = 3
/** Least room for the miners over the minimum of the server */
const MIN_BOARD_ROOM = 1000
/** Transactions under this cost more than they are worth */
const MIN_ONCHAIN_PAYOUT = 1000

type SwapLimits = {
  /** Smallest deposit the server takes, after the fee of the miners */
  minBoard: number
  /** Most sats the server puts in one piece, 0 when it does not say */
  maxVtxo: number
}

function roundUp(sats: number) {
  return Math.ceil(sats / 100) * 100
}

/** Fee of the miners to board `inputs` coins at a fee rate (sat/vB) */
function getBoardFee(feeRate: number, inputs = 1) {
  return Math.ceil(
    Math.max(0, feeRate) * (BOARD_VBYTES + (inputs - 1) * BOARD_INPUT_VBYTES)
  )
}

/**
 * Smallest deposit to ask for. The fee is taken from the deposit, and the
 * server looks at what is left: exactly its minimum would be refused. Twice
 * the fee rate, because it can go up until the deposit confirms.
 */
function getMinDeposit(minBoard: number, feeRate: number | null) {
  const fee = feeRate ? getBoardFee(2 * feeRate, BOARD_INPUTS) : 0
  return minBoard + roundUp(Math.max(MIN_BOARD_ROOM, fee))
}

/** Sats to add to a deposit that is under the minimum. It becomes two coins */
function getMissingDeposit(
  arrived: number,
  minBoard: number,
  feeRate: number | null
) {
  const fee = feeRate ? getBoardFee(2 * feeRate, 2) : 0
  return roundUp(
    Math.max(0, minBoard - arrived) + Math.max(MIN_BOARD_ROOM, fee)
  )
}

/** Most sats of one swap, `null` when no limit is known */
function getMaxSwap(maxVtxo: number, maxReceive: number | null) {
  const limits = [maxVtxo, maxReceive ?? 0].filter((limit) => limit > 0)
  return limits.length > 0 ? Math.min(...limits) : null
}

/**
 * Limit for Lightning payments, read from the error of the server because it
 * is not told in any other way:
 * `lightning receive amount exceeds limit of 0.10000000 BTC` or, before,
 * `Requested amount exceeds lightning receive limit of 0.02750000 BTC`
 */
function parseReceiveLimit(message: string) {
  const match =
    /lightning receive (?:amount exceeds )?limit of\s+([\d.]+)\s*BTC/i.exec(
      message
    )
  const sats = Math.round(Number(match?.[1]) * SATS_IN_BTC)
  return sats > 0 ? sats : null
}

/**
 * Whether the server refused a deposit because it is under its minimum:
 * `board amount of 0.00049879 BTC is less than minimum board amount required
 * by server (0.00050000 BTC)`
 */
function isUnderMinBoard(message: string) {
  return /board amount of\s+[\d.]+\s*BTC\s+is less than minimum/i.test(message)
}

export type { SwapLimits }
export {
  getBoardFee,
  getMaxSwap,
  getMinDeposit,
  getMissingDeposit,
  isUnderMinBoard,
  MIN_ONCHAIN_PAYOUT,
  parseReceiveLimit
}
