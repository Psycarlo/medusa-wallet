const MAX_DECIMAL_PLACES = 8
const MAX_SATS = 21_000_000 * 100_000_000

/** Number of decimal places of a value, up to 8 (satoshi precision) */
function getDecimalPlaces(value: number) {
  if (!Number.isFinite(value) || Number.isInteger(value)) return 0

  // toFixed avoids exponent notation and floating point noise
  const decimalPart = value
    .toFixed(MAX_DECIMAL_PLACES)
    .replace(/0+$/, '')
    .split('.')[1]

  return decimalPart ? decimalPart.length : 0
}

/** Change from one value to another, with 2 decimals at most */
function getPercentageChange(oldValue: number, newValue: number) {
  if (oldValue === 0) return 0
  return Number((((newValue - oldValue) / oldValue) * 100).toFixed(2))
}

/** Sats that a link or a QR code asks for, `0` when there can't be that many */
function parseSats(value: string | number | undefined) {
  const sats = Math.floor(Number(value))
  return sats > 0 && sats <= MAX_SATS ? sats : 0
}

export { getDecimalPlaces, getPercentageChange, parseSats }
