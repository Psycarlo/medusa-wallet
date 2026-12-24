import * as SecureStore from 'expo-secure-store'

/**
 * Secrets, kept by the Android Keystore or the iOS Keychain. Everything here
 * is synchronous because the encrypted storage has to open before the first
 * render.
 */
const VERSION = '1'

function getVersionedKey(key: string) {
  return `${VERSION}_${key}`
}

function setSecret(key: string, value: string) {
  SecureStore.setItem(getVersionedKey(key), value, {
    // Never copied to another device or to a backup
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  })
}

function getSecret(key: string) {
  return SecureStore.getItem(getVersionedKey(key))
}

async function deleteSecret(key: string) {
  await SecureStore.deleteItemAsync(getVersionedKey(key))
}

export { deleteSecret, getSecret, setSecret }
