import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

import useT from './useT'

/** How long what was pressed says it */
const DURATION = 1500

/** Copies. `copied` is for the button to say so, and not for long */
function useCopy() {
  const t = useT()
  const [copiedAt, setCopiedAt] = useState<number | null>(null)

  useEffect(() => {
    if (copiedAt === null) return
    const timer = setTimeout(() => setCopiedAt(null), DURATION)
    return () => clearTimeout(timer)
  }, [copiedAt])

  async function copy(value: string) {
    await Clipboard.setStringAsync(value)
    setCopiedAt(Date.now())
    AccessibilityInfo.announceForAccessibility(t('copied'))
  }

  return { copy, copied: copiedAt !== null }
}

export default useCopy
