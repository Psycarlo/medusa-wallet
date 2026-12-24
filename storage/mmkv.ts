import { getRandomBytes } from 'expo-crypto'
import { Networking } from 'react-native'
import {
  createMMKV,
  deleteMMKV,
  existsMMKV,
  type MMKV
} from 'react-native-mmkv'
import type { StateStorage } from 'zustand/middleware'

import { getSecret, setSecret } from './secure'

const ENCRYPTION_KEY = 'medusa_storage_key'
const LAST_BACKGROUND_TIMESTAMP_KEY = 'lastBackgroundTimestamp'

const STORAGE_ID = 'medusa.encrypted'
/** Plain text storage used up to v0.3.0 */
const LEGACY_STORAGE_ID = 'mmkv.medusa'
const MIGRATED_KEY = 'migratedFromPlainText'

/** 32 characters, the size of an AES-256 key for MMKV */
function createEncryptionKey() {
  return Array.from(getRandomBytes(16), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('')
}

/**
 * Copies the values one by one. `importAllFrom` keeps small values as pointers
 * into the file they came from, so deleting that file closes the app.
 */
function copyLegacyStorage(to: MMKV) {
  const legacy = createMMKV({ id: LEGACY_STORAGE_ID })

  for (const key of legacy.getAllKeys()) {
    // The only one that is not a text
    const value =
      key === LAST_BACKGROUND_TIMESTAMP_KEY
        ? legacy.getNumber(key)
        : legacy.getString(key)
    if (value !== undefined) to.set(key, value)
  }
}

/**
 * Opens the encrypted storage. Its key lives in the secure storage of the
 * device, so a copy of the files is useless without the device.
 */
function openStorage() {
  let encryptionKey = getSecret(ENCRYPTION_KEY)

  if (!encryptionKey) {
    // Without its key a storage can't be read, and MMKV would mix both keys
    if (existsMMKV(STORAGE_ID)) deleteMMKV(STORAGE_ID)
    encryptionKey = createEncryptionKey()
    setSecret(ENCRYPTION_KEY, encryptionKey)
  }

  const encryptedStorage = createMMKV({
    id: STORAGE_ID,
    encryptionKey,
    encryptionType: 'AES-256'
  })

  // Copy first, delete after: closing the app halfway only repeats the copy
  if (existsMMKV(LEGACY_STORAGE_ID)) {
    if (!encryptedStorage.getBoolean(MIGRATED_KEY)) {
      copyLegacyStorage(encryptedStorage)
      encryptedStorage.set(MIGRATED_KEY, true)
    }
    // They had the access token
    Networking.clearCookies(() => {})
    deleteMMKV(LEGACY_STORAGE_ID)
  }

  return encryptedStorage
}

const storage = openStorage()

const mmkvStorage: StateStorage = {
  setItem: (name, value) => {
    storage.set(name, value)
  },
  getItem: (name) => storage.getString(name) ?? null,
  removeItem: (name) => {
    storage.remove(name)
  }
}

function setLastBackgroundTimestamp(timestamp: number) {
  storage.set(LAST_BACKGROUND_TIMESTAMP_KEY, timestamp)
}

function getLastBackgroundTimestamp() {
  return storage.getNumber(LAST_BACKGROUND_TIMESTAMP_KEY) ?? null
}

export { getLastBackgroundTimestamp, mmkvStorage, setLastBackgroundTimestamp }
