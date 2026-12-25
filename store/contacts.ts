import { randomUUID } from 'expo-crypto'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { mmkvStorage } from '@/storage/mmkv'
import type { Contact } from '@/types/contact'

type ContactsState = {
  /** By account (see `getAccountId`). Kept after signing out */
  contacts: Record<string, Contact[]>
}

type ContactsActions = {
  saveContact: (accountId: string, contact: Omit<Contact, 'id'>) => void
  deleteContact: (accountId: string, id: Contact['id']) => void
}

function sortByName(contacts: Contact[]) {
  return [...contacts].sort((a, b) => a.name.localeCompare(b.name))
}

const useContactsStore = create<ContactsState & ContactsActions>()(
  persist(
    (set) => ({
      contacts: {},
      saveContact: (accountId, { name, address }) => {
        set(({ contacts }) => {
          const saved = contacts[accountId] ?? []
          // An address belongs to one contact: saving it again renames it
          const existing = saved.find((contact) => contact.address === address)
          const contact = { id: existing?.id ?? randomUUID(), name, address }

          return {
            contacts: {
              ...contacts,
              [accountId]: sortByName([
                ...saved.filter(({ id }) => id !== contact.id),
                contact
              ])
            }
          }
        })
      },
      deleteContact: (accountId, id) => {
        set(({ contacts }) => ({
          contacts: {
            ...contacts,
            [accountId]: (contacts[accountId] ?? []).filter(
              (contact) => contact.id !== id
            )
          }
        }))
      }
    }),
    {
      name: 'medusa-contacts',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1
    }
  )
)

export { useContactsStore }
