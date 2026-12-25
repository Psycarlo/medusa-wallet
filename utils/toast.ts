import { toast as sonner } from 'sonner-native'

import haptics from './haptics'

/** Messages over the screen. How something ended is also felt */
const toast = {
  success: (...message: Parameters<typeof sonner.success>) => {
    haptics.success()
    sonner.success(...message)
  },
  error: (...message: Parameters<typeof sonner.error>) => {
    haptics.error()
    sonner.error(...message)
  },
  info: (...message: Parameters<typeof sonner.info>) => {
    sonner.info(...message)
  }
}

export default toast
