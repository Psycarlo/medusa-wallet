/** Secure storage of the phone, in memory */
// Out of the module, so it is still there when a test loads the app again
const phone = globalThis as { secrets?: Map<string, string> }
const items = (phone.secrets ??= new Map())

function setItem(key: string, value: string) {
  items.set(key, value)
}

function getItem(key: string) {
  return items.get(key) ?? null
}

async function deleteItemAsync(key: string) {
  items.delete(key)
}

/** @public Used by `storage/secure` */
export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = 1

export { deleteItemAsync, getItem, setItem }
