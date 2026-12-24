import Svg, { Path } from 'react-native-svg'

import { type IconName, lineIcons, solidIcons } from '@/config/icons'
import { Colors } from '@/styles'

type MIconProps = {
  name: IconName
  size?: number
  color?: string
}

/** Decorative: whatever holds it says what it means to screen readers */
export default function MIcon({
  name,
  size = 20,
  color = Colors.white
}: MIconProps) {
  const solid = name in solidIcons
  const paths = { ...lineIcons, ...solidIcons }[name]

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={solid ? color : 'none'}
      stroke={solid ? 'none' : color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
    >
      {paths.map((d) => (
        <Path key={d} d={d} />
      ))}
    </Svg>
  )
}
