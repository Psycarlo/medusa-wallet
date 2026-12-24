import { useContactsStore } from '@/store/contacts'

const ACCOUNT = 'wallet.medusa.bz/user'

function getContacts(account = ACCOUNT) {
  return useContactsStore.getState().contacts[account] ?? []
}

function save(name: string, address: string, account = ACCOUNT) {
  useContactsStore.getState().saveContact(account, { name, address })
}

describe('contacts store', () => {
  beforeEach(() => useContactsStore.setState({ contacts: {} }))

  it('should sort them by name', () => {
    save('Hal', 'hal@medusa.bz')
    save('Ana', 'ana@medusa.bz')
    save('Zé', 'ze@medusa.bz')
    expect(getContacts().map(({ name }) => name)).toEqual(['Ana', 'Hal', 'Zé'])
  })

  it('should have one contact for each address', () => {
    save('Hal', 'hal@medusa.bz')
    const [{ id }] = getContacts()
    save('Hal Finney', 'hal@medusa.bz')
    expect(getContacts()).toEqual([
      { id, name: 'Hal Finney', address: 'hal@medusa.bz' }
    ])
  })

  it('should keep the ones of each account apart', () => {
    save('Hal', 'hal@medusa.bz')
    save('Ana', 'ana@medusa.bz', 'other')
    expect(getContacts()).toHaveLength(1)
    expect(getContacts('other')).toHaveLength(1)
  })

  it('should delete one', () => {
    save('Hal', 'hal@medusa.bz')
    save('Ana', 'ana@medusa.bz')
    useContactsStore.getState().deleteContact(ACCOUNT, getContacts()[0].id)
    expect(getContacts().map(({ name }) => name)).toEqual(['Hal'])
  })
})
