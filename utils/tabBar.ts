export const TAB_BAR_HEIGHT = 64
/** From the bar to the safe area */
export const TAB_BAR_GAP = 12
export const TAB_BAR_PADDING = 6

const MAX_INACTIVE_WIDTH = 72
/** Room for the icon and the longest label */
const MIN_ACTIVE_WIDTH = 124
/** The border of the pill is part of its width */
const BORDER = 1

/**
 * The active tab takes what the others leave, and the blob covers it. Works
 * with any number of tabs.
 */
export function getTabLayout(
  pillWidth: number,
  tabCount: number,
  activeIndex: number
) {
  const inner = Math.max(pillWidth - (TAB_BAR_PADDING + BORDER) * 2, 0)
  const others = Math.max(tabCount - 1, 1)
  const inactive = Math.max(
    Math.min(MAX_INACTIVE_WIDTH, (inner - MIN_ACTIVE_WIDTH) / others),
    0
  )
  const active = inner - inactive * (tabCount - 1)

  const blobLeft = TAB_BAR_PADDING + Math.max(activeIndex, 0) * inactive
  return {
    widths: Array.from({ length: tabCount }, (_, index) =>
      index === activeIndex ? active : inactive
    ),
    blobLeft,
    blobRight: blobLeft + active
  }
}
