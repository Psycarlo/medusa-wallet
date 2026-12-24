import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { toast } from 'sonner-native'

import MButton from '@/components/MButton'
import MTextInput from '@/components/MTextInput'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MStack from '@/layouts/MStack'

type SwapAddressProps = {
  value: string
  onChange: (text: string) => void
  /** All at once, so it can also have an amount */
  onPaste: (text: string) => void
  onScan?: () => void
  invalid: boolean
  inBottomSheet?: boolean
}

/** Bitcoin address that receives the sats */
export default function SwapAddress({
  value,
  onChange,
  onPaste,
  onScan,
  invalid,
  inBottomSheet
}: SwapAddressProps) {
  const t = useT()
  // Half of an address is not a mistake
  const [isTyping, setIsTyping] = useState(false)
  const showProblem = invalid && !isTyping

  async function handlePaste() {
    const text = (await Clipboard.getStringAsync()).trim()
    if (text) onPaste(text)
    else toast.error(t('clipboardEmpty'))
  }

  return (
    <MStack gap="sm">
      <MTextInput
        label={t('swap.toAddress')}
        placeholder={t('swap.addressPlaceholder')}
        value={value}
        onChangeText={onChange}
        onFocus={() => setIsTyping(true)}
        onBlur={() => setIsTyping(false)}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        inBottomSheet={inBottomSheet}
        invalid={showProblem}
        hint={showProblem ? t('swap.notAddress') : undefined}
      />
      <MRow gap="sm">
        <MButton
          text={t('paste')}
          icon="copy"
          size="small"
          variant="secondary"
          style={styles.button}
          onPress={handlePaste}
        />
        {onScan && (
          <MButton
            text={t('scan')}
            icon="scan"
            size="small"
            variant="secondary"
            style={styles.button}
            onPress={onScan}
          />
        )}
      </MRow>
    </MStack>
  )
}

const styles = StyleSheet.create({
  button: {
    flex: 1
  }
})
