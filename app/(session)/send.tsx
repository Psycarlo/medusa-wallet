import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { StyleSheet } from 'react-native'

import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MContactSheet from '@/components/MContactSheet'
import MIconButton from '@/components/MIconButton'
import MListItem from '@/components/MListItem'
import MTextInput from '@/components/MTextInput'
import useContacts from '@/hooks/useContacts'
import useOpenDestination from '@/hooks/useOpenDestination'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { TranslationKey } from '@/locales'
import { Colors } from '@/styles'
import type { Contact } from '@/types/contact'

const NEW_CONTACT: Partial<Contact> = {}

export default function Send() {
  const t = useT()
  const router = useRouter()
  const params = useLocalSearchParams<{ walletId?: string; input?: string }>()
  const { walletId } = params
  const { openInput } = useOpenDestination({ walletId })
  const { contacts } = useContacts()

  const [input, setInput] = useState(params.input ?? '')
  const [problem, setProblem] = useState<TranslationKey | null>(null)
  const [contact, setContact] = useState(NEW_CONTACT)
  const contactSheetRef = useRef<MSheetRef>(null)

  function handleChange(text: string) {
    setInput(text)
    setProblem(null)
  }

  async function handleOpen(destination: string) {
    setProblem(await openInput(destination))
  }

  async function handlePaste() {
    const text = (await Clipboard.getStringAsync()).trim()
    if (!text) return setProblem('clipboardEmpty')
    setInput(text)
    handleOpen(text)
  }

  function handleContact(nextContact: Partial<Contact>) {
    setContact(nextContact)
    contactSheetRef.current?.present()
  }

  return (
    <MScreen
      title={t('send')}
      leave="close"
      footer={
        <MButton
          text={t('continue')}
          disabled={!input.trim()}
          onPress={() => handleOpen(input)}
        />
      }
    >
      <MStack gap="lg">
        <MStack gap="sm">
          <MTextInput
            label={t('recipient')}
            placeholder={t('recipientPlaceholder')}
            value={input}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={handleChange}
            invalid={!!problem}
            hint={problem ? t(problem) : undefined}
          />
          <MRow gap="sm">
            <MButton
              text={t('paste')}
              icon="copy"
              variant="secondary"
              style={styles.button}
              onPress={handlePaste}
            />
            <MButton
              text={t('scan')}
              icon="scan"
              variant="secondary"
              style={styles.button}
              onPress={() =>
                router.navigate({
                  pathname: '/scan',
                  params: walletId ? { walletId } : {}
                })
              }
            />
          </MRow>
        </MStack>
        <MCard title={t('contacts')} list>
          {contacts.map((item) => (
            <MListItem
              key={item.id}
              icon="contact"
              title={item.name}
              subtitle={item.address}
              onPress={() => {
                setInput(item.address)
                handleOpen(item.address)
              }}
              trailing={
                <MIconButton
                  inline
                  icon="pencil"
                  label={`${t('editContact')}: ${item.name}`}
                  size={18}
                  color={Colors.muted}
                  onPress={() => handleContact(item)}
                />
              }
            />
          ))}
          <MListItem
            icon="plus"
            title={t('newContact')}
            onPress={() => handleContact(NEW_CONTACT)}
          />
        </MCard>
      </MStack>
      <MContactSheet ref={contactSheetRef} contact={contact} />
    </MScreen>
  )
}

const styles = StyleSheet.create({
  button: {
    flex: 1
  }
})
