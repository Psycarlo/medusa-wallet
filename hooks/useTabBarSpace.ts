import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { space } from '@/styles'
import { TAB_BAR_GAP, TAB_BAR_HEIGHT } from '@/utils/tabBar'

/** Bottom padding for what scrolls behind the floating navigation */
function useTabBarSpace() {
  const { bottom } = useSafeAreaInsets()
  return bottom + TAB_BAR_GAP + TAB_BAR_HEIGHT + space.lg
}

export default useTabBarSpace
