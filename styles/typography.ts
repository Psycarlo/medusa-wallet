export const regular = 'Outfit-Regular'
export const medium = 'Outfit-Medium'
export const semibold = 'Outfit-Semibold'
export const bold = 'Outfit-Bold'

export const textSizes = {
  caption: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 15, lineHeight: 21 },
  title: { fontSize: 18, lineHeight: 24 },
  heading: { fontSize: 26, lineHeight: 32 },
  display: { fontSize: 44, lineHeight: 52 }
}

export type TextSize = keyof typeof textSizes
