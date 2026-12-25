/** `1.10.0` is greater than `1.9.0` */
function isGreaterVersion(a: string, b: string) {
  const partsA = a.split('.').map(Number)
  const partsB = b.split('.').map(Number)

  for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
    const difference = (partsA[i] || 0) - (partsB[i] || 0)
    if (difference !== 0) return difference > 0
  }
  return false
}

export { isGreaterVersion }
