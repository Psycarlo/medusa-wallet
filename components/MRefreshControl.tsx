import { RefreshControl } from 'react-native'

import { Colors } from '@/styles'

type MRefreshControlProps = Pick<
  React.ComponentProps<typeof RefreshControl>,
  'refreshing' | 'onRefresh'
>

/** The scroll view puts its content in it, so it needs all of its props */
export default function MRefreshControl(props: MRefreshControlProps) {
  return (
    <RefreshControl
      tintColor={Colors.bitcoin}
      colors={[Colors.bitcoin]}
      progressBackgroundColor={Colors.raised}
      {...props}
    />
  )
}
