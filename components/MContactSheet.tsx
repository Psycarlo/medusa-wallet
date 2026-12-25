import { type RefObject, useRef, useState } from 'react'
import type { TextInputInstance } from 'react-native'

import useContacts from '@/hooks/useContacts'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import type { Contact } from '@/types/contact'
import { isLightningAddress } from '@/utils/destination'

import MBottomSheet, { type MSheetRef } from './MBottomSheet'
import MButton from './MButton'
import MConfirmSheet from './MConfirmSheet'
import MTextInput from './MTextInput'

const MAX_NAME_LENGTH = 40

type MContactSheetProps = {
  ref: RefObject<MSheetRef | null>
  /** The one to change. Without `id` it is a new one */
  contact: Partial<Contact>
}

function ContactForm({
  contact,
  onDone,
  onDelete
}: {
  contact: Partial<Contact>
  onDone: () => void
  onDelete: () => void
}) {
  const t = useT()
  const { save, remove } = useContacts()
  const [name, setName] = useState(contact.name ?? '')
  const [address, setAddress] = useState(contact.address ?? '')
  const addressRef = useRef<TextInputInstance>(null)

  const cleanAddress = address.trim().toLowerCase()
  const isAddressValid = isLightningAddress(cleanAddress)
  // Half of an address is not a mistake
  const [isTyping, setIsTyping] = useState(false)
  const isWrong = !!cleanAddress && !isAddressValid && !isTyping

  function handleSave() {
    // Contacts are found by address, so a new address is a new contact
    if (contact.id && contact.address !== cleanAddress) remove(contact.id)
    save({ name: name.trim(), address: cleanAddress })
    onDone()
  }

  return (
    <>
      <MTextInput
        inBottomSheet
        autoFocus
        label={t('name')}
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoCapitalize="words"
        returnKeyType="next"
        submitBehavior="submit"
        onChangeText={setName}
        onSubmitEditing={() => addressRef.current?.focus()}
      />
      <MTextInput
        ref={addressRef}
        inBottomSheet
        label={t('lightningAddress')}
        placeholder="name@example.com"
        value={address}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onFocus={() => setIsTyping(true)}
        onBlur={() => setIsTyping(false)}
        invalid={isWrong}
        hint={isWrong ? t('errors.lightningAddress') : undefined}
        onChangeText={setAddress}
      />
      <MStack gap="xs">
        <MButton
          text={t('save')}
          disabled={!name.trim() || !isAddressValid}
          onPress={handleSave}
        />
        {contact.id && (
          <MButton
            text={t('deleteContact')}
            variant="danger"
            onPress={onDelete}
          />
        )}
      </MStack>
    </>
  )
}

export default function MContactSheet({ ref, contact }: MContactSheetProps) {
  const t = useT()
  const { remove } = useContacts()
  const deleteRef = useRef<MSheetRef>(null)

  return (
    <>
      <MBottomSheet
        ref={ref}
        title={contact.id ? t('editContact') : t('newContact')}
      >
        <ContactForm
          contact={contact}
          onDone={() => ref.current?.dismiss()}
          onDelete={() => {
            ref.current?.dismiss()
            deleteRef.current?.present()
          }}
        />
      </MBottomSheet>
      <MConfirmSheet
        ref={deleteRef}
        title={t('deleteWalletQuestion', { name: contact.name })}
        description={t('deleteContactDescription')}
        confirm={t('deleteContact')}
        onConfirm={() => {
          deleteRef.current?.dismiss()
          if (contact.id) remove(contact.id)
        }}
      />
    </>
  )
}
