// Restore Node's fetch (saved by tests/environment.js) for API tests
if (globalThis.__NODE_FETCH__) {
  Object.defineProperty(globalThis, 'fetch', {
    value: globalThis.__NODE_FETCH__,
    writable: true,
    configurable: true
  })
}

// Native modules without an implementation for Jest that remembers anything
jest.mock('react-native-mmkv', () => require('./helpers/mmkv'))
jest.mock('expo-secure-store', () => require('./helpers/secureStore'))
jest.mock('expo-crypto', () => {
  const { randomBytes, randomUUID } = require('node:crypto')
  return { getRandomBytes: randomBytes, randomUUID }
})
