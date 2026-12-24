/** Only distances of the app: between things and inside them */
export const space = {
  none: 0,
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48
}

export type Space = keyof typeof space

/** Left and right margin of every screen */
export const screenPadding = space.md + space.xxs

export const radius = {
  /** Inputs, buttons, icons */
  sm: 12,
  /** Cards */
  md: 20,
  /** Sheets */
  lg: 28,
  full: 999
}

/** Smallest area that is easy to touch */
export const touchSize = 44

/** Title of a screen, with the way out at its side */
export const headerHeight = 56
