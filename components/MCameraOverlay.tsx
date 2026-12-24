import { StyleSheet, useWindowDimensions } from 'react-native'
import Svg, { Path } from 'react-native-svg'

import { Colors, radius, space } from '@/styles'

const MAX_SIZE = 300
const CORNER = 36

/** Where the window for the code is, on any screen */
function getScanArea(width: number, height: number) {
  const size = Math.min(MAX_SIZE, width - space.xl * 2, height * 0.45)
  return {
    size,
    left: (width - size) / 2,
    top: Math.max((height - size) * 0.38, 0)
  }
}

/** Darkens everything but a window for the QR code */
export default function MCameraOverlay() {
  const { width, height } = useWindowDimensions()
  const { size, left, top } = getScanArea(width, height)
  const r = radius.lg
  const right = left + size
  const bottom = top + size

  // Full-screen rect with a rounded-rect hole (even-odd fill)
  const mask = [
    `M0 0H${width}V${height}H0Z`,
    `M${left + r} ${top}H${right - r}`,
    `A${r} ${r} 0 0 1 ${right} ${top + r}`,
    `V${bottom - r}`,
    `A${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H${left + r}`,
    `A${r} ${r} 0 0 1 ${left} ${bottom - r}`,
    `V${top + r}`,
    `A${r} ${r} 0 0 1 ${left + r} ${top}Z`
  ].join('')

  const corners = [
    `M${left} ${top + CORNER}V${top + r}A${r} ${r} 0 0 1 ${left + r} ${top}H${left + CORNER}`,
    `M${right - CORNER} ${top}H${right - r}A${r} ${r} 0 0 1 ${right} ${top + r}V${top + CORNER}`,
    `M${right} ${bottom - CORNER}V${bottom - r}A${r} ${r} 0 0 1 ${right - r} ${bottom}H${right - CORNER}`,
    `M${left + CORNER} ${bottom}H${left + r}A${r} ${r} 0 0 1 ${left} ${bottom - r}V${bottom - CORNER}`
  ].join('')

  return (
    <Svg
      width={width}
      height={height}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    >
      <Path d={mask} fill={Colors.dark} fillOpacity={0.72} fillRule="evenodd" />
      <Path
        d={corners}
        fill="none"
        stroke={Colors.bitcoin}
        strokeWidth={4}
        strokeLinecap="round"
      />
    </Svg>
  )
}
