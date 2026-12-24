/**
 * MMKV in memory. Unlike the one that comes with the library, storages with
 * the same id share their content and need the right encryption key.
 */
type Value = string | number | boolean
type File = { encryptionKey?: string; values: Map<string, Value> }
type Configuration = { id: string; encryptionKey?: string }

// Out of the module, so it is still there when a test loads the app again
const phone = globalThis as { mmkvFiles?: Map<string, File> }
const files = (phone.mmkvFiles ??= new Map())

function createMMKV({ id, encryptionKey }: Configuration) {
  const file = files.get(id) ?? { encryptionKey, values: new Map() }
  if (file.encryptionKey !== encryptionKey)
    throw new Error(`Wrong encryption key for ${id}`)
  files.set(id, file)
  const { values } = file

  function read<T extends Value>(key: string, type: string) {
    const value = values.get(key)
    return typeof value === type ? (value as T) : undefined
  }

  return {
    get length() {
      return values.size
    },
    set: (key: string, value: Value) => {
      values.set(key, value)
    },
    remove: (key: string) => values.delete(key),
    getString: (key: string) => read<string>(key, 'string'),
    getNumber: (key: string) => read<number>(key, 'number'),
    getBoolean: (key: string) => read<boolean>(key, 'boolean'),
    getAllKeys: () => [...values.keys()],
    importAllFrom: (other: { getAllKeys: () => string[]; id: string }) => {
      const source = files.get(other.id)?.values ?? new Map<string, Value>()
      for (const [key, value] of source) values.set(key, value)
      return source.size
    },
    id
  }
}

function existsMMKV(id: string) {
  return files.has(id)
}

/** @public Used by `storage/mmkv` */
export function deleteMMKV(id: string) {
  return files.delete(id)
}

/** What a storage holds, without opening it */
function readMMKV(id: string) {
  return Object.fromEntries(files.get(id)?.values ?? [])
}

/** As if the app was just installed */
function resetMMKV() {
  files.clear()
}

export { createMMKV, existsMMKV, readMMKV, resetMMKV }
