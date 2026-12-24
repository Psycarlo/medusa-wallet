import { Switch } from 'react-native'

import { Colors } from '@/styles'

type MSwitchProps = Pick<
  React.ComponentProps<typeof Switch>,
  'value' | 'onValueChange' | 'accessibilityLabel'
>

export default function MSwitch({ value, ...props }: MSwitchProps) {
  return (
    <Switch
      value={value}
      trackColor={{ false: Colors.pressed, true: Colors.bitcoin }}
      thumbColor={value ? Colors.white : Colors.muted}
      ios_backgroundColor={Colors.pressed}
      {...props}
    />
  )
}
