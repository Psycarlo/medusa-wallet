/** @type {import('jest').Config} */

process.env.TZ = 'UTC'

const config = {
  preset: 'jest-expo',
  testEnvironment: '<rootDir>/tests/environment.js',
  // Every file in these folders is a test, so a wrong name can't hide one
  testMatch: ['**/tests/(unit|int)/**/*.ts?(x)'],
  passWithNoTests: false,
  setupFiles: ['<rootDir>/tests/setup.js'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|bdk-rn|react-native-svg|@scure/.*|@noble/.*|bitcoin-decoder|light-bolt12-decoder|nostr-tools)'
  ]
}

module.exports = config
