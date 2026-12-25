import { useContactsStore } from '@/store/contacts'
import { useSettingsStore } from '@/store/settings'
import type { Contact } from '@/types/contact'
import { getAccountId } from '@/utils/wallet'

import useUser from './query/useUser'

const NO_CONTACTS: Contact[] = []

/** Contacts of the account that is signed in */
function useContacts() {
  const { data: user } = useUser()
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)
  const accountId = user ? getAccountId(user, lnbitsUrl) : ''
  const contacts = useContactsStore(
    (state) => state.contacts[accountId] ?? NO_CONTACTS
  )
  const saveContact = useContactsStore((state) => state.saveContact)
  const deleteContact = useContactsStore((state) => state.deleteContact)

  return {
    contacts,
    findByAddress: (address?: string) =>
      contacts.find((contact) => contact.address === address),
    save: (contact: Omit<Contact, 'id'>) => saveContact(accountId, contact),
    remove: (id: Contact['id']) => deleteContact(accountId, id)
  }
}

export default useContacts
