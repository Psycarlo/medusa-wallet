import { ActivityIndicator } from 'react-native'

import { Colors } from '@/styles'

type MSpinnerProps = {
  size?: 'small' | 'large'
  color?: string
}

export default function MSpinner({
  size = 'small',
  color = Colors.bitcoin
}: MSpinnerProps) {
  return <ActivityIndicator size={size} color={color} />
}
