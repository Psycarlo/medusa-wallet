import * as Clipboard from 'expo-clipboard'
import { toast } from 'sonner-native'

import haptics from '@/utils/haptics'

import useT from './useT'

/** Copies and says so */
function useCopy() {
  const t = useT()

  return async (value: string) => {
    await Clipboard.setStringAsync(value)
    haptics.select()
    toast.success(t('copied'), { id: 'copied', duration: 2000 })
  }
}

export default useCopy
