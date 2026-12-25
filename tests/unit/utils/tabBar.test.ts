import { getTabLayout, TAB_BAR_PADDING } from '@/utils/tabBar'

function getTotal(widths: number[]) {
  return widths.reduce((total, width) => total + width, 0)
}

describe('getTabLayout', () => {
  it.each([
    [300, 3],
    [240, 3],
    [300, 2],
    [600, 3],
    [150, 3]
  ])('should fill a pill of %i with %i tabs', (width, count) => {
    for (let index = 0; index < count; index++) {
      const { widths, blobLeft, blobRight } = getTabLayout(width, count, index)
      expect(widths).toHaveLength(count)
      expect(Math.min(...widths)).toBeGreaterThanOrEqual(0)
      // Both sides have the padding and the border
      expect(getTotal(widths)).toBeCloseTo(width - (TAB_BAR_PADDING + 1) * 2)

      // The blob is behind the active tab
      expect(blobLeft).toBeCloseTo(
        TAB_BAR_PADDING + getTotal(widths.slice(0, index))
      )
      expect(blobRight - blobLeft).toBeCloseTo(widths[index])
    }
  })

  it('should give the active tab room for its label', () => {
    const { widths } = getTabLayout(260, 3, 1)
    expect(widths[1]).toBeGreaterThanOrEqual(124)
    expect(widths[0]).toBe(widths[2])
  })

  it('should not break before it is measured', () => {
    const { widths, blobLeft, blobRight } = getTabLayout(0, 3, -1)
    expect(getTotal(widths)).toBe(0)
    expect(blobLeft).toBe(blobRight)
  })
})
