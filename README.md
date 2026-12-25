![Medusa banner](assets/banner.jpg)

<div align="center">
<h1>Medusa Wallet</h1>
<p>Open source Lightning wallet with no KYC</p>
</div>

Medusa is a Bitcoin Lightning wallet for Android, on top of [LNbits](https://github.com/lnbits/lnbits). Create an account with a username and a password, get a Lightning address, and pay and get paid in seconds. It works with the Medusa server or with your own.

## Screenshots

![The splash, the wallet, receiving and a payment that was sent](assets/screenshots/wallet.jpg)

![The activity, the scanner, the bridge and a swap in progress](assets/screenshots/bridge.jpg)

## Features

- **Send** to invoices, Lightning addresses, LNURLs and Bitcoin addresses: paste, scan or pick a contact, and see the fee before paying
- **Receive** with a Lightning address or an invoice
- **Swap** between Lightning and on-chain on the phone, with [Bark](https://second.tech), without handing the sats to a swap service
- **Organize** with several wallets per account and a full history to search and filter
- **Fiat values** in 32 currencies, now and at the time of each payment
- **Protect** it with a PIN or biometrics, and hide the balance. What the app stores is encrypted
- **English and Portuguese**

## Download

Get the APK from the [latest release](https://github.com/Psycarlo/medusa-wallet/releases/latest) or from [Zapstore](https://zapstore.dev). Each release has the SHA-256 of its APK.

## Getting started

### Requirements

- [Node](https://nodejs.org/), in the version of [.node-version](.node-version)
- [pnpm](https://pnpm.io/installation) 12
- [Android Studio](https://developer.android.com/studio), with JDK 17
- Optionally, an [LNbits](https://github.com/lnbits/lnbits) server of your own

### 1. Install

```bash
pnpm install
```

On Windows the generated C++ paths can go over the limit of 260 characters. Clone the repository into a short path, such as `C:\dev`.

### 2. Run

```bash
pnpm android        # builds the app and opens it on a phone or an emulator
```

The first time it generates the `android` folder from `app.json`, with [prebuild](https://docs.expo.dev/workflow/continuous-native-generation/). It is not committed. Run `npx expo prebuild --clean` after changing native config or dependencies.

Once the app is installed, `pnpm start` is enough.

### 3. Use your own server (optional)

The app starts on the Medusa server. To use another one, tap the name of the server at the bottom of the sign-in screen.

### Checks

```bash
pnpm type-check     # TypeScript
pnpm test:unit      # unit tests and simulated swaps, offline
pnpm lint           # oxlint
pnpm format         # oxfmt, `pnpm format:fix` to write
pnpm dead-code      # knip: unused files, exports and dependencies
```

CI runs all of them on every pull request. `pnpm test:int` calls the real price API, so it runs once a day instead.

### Contributing

[AGENTS.md](AGENTS.md) is the short guide to the code: the layout, the state machines in `machines/` and how swaps work. Swaps move real sats, so a change there also goes through [docs/swap-tests.md](docs/swap-tests.md).

## Releasing

1. Set the version in `package.json` and `app.json`, and add one to `versionCode`.
2. Write what changed for users in [CHANGELOG.md](CHANGELOG.md).
3. Go through the lists in [docs/swap-tests.md](docs/swap-tests.md) if the release touches swaps.
4. Build the signed APK with the `production` profile of [eas.json](eas.json).
5. Publish it on GitHub with its SHA-256, then on Zapstore.

## Tech stack

- [Expo](https://expo.dev/) and [React Native](https://reactnative.dev/) with the [React Compiler](https://react.dev/learn/react-compiler) — app framework
- [Expo Router](https://docs.expo.dev/router/introduction/) — navigation
- [LNbits](https://lnbits.com/) — accounts, wallets and Lightning payments
- [Bark](https://second.tech) — Ark wallet on the phone that runs the swaps
- [TanStack Query](https://tanstack.com/query) — server state
- [Zustand](https://zustand.docs.pmnd.rs/) on [MMKV](https://github.com/mrousavy/react-native-mmkv) — app state, encrypted on the phone
- [Zod](https://zod.dev/) — validation of everything the servers answer
- [Reanimated](https://docs.swmansion.com/react-native-reanimated/) and [Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/) — animations and gestures
- [Skia](https://shopify.github.io/react-native-skia/) — animated splash
- [FlashList](https://shopify.github.io/flash-list/) — long lists
- [Bottom Sheet](https://gorhom.dev/react-native-bottom-sheet/) — sheets
- [Sonner Native](https://github.com/gunnartorfis/sonner-native) — toasts
- [Jest](https://jestjs.io/), [oxlint and oxfmt](https://oxc.rs/), [knip](https://knip.dev/) — tests, lint, format and dead code
- [Outfit](https://fonts.google.com/specimen/Outfit) — typeface

## License

Released under the **MIT** license — see the [LICENSE](LICENSE) file for details.

Parts of the swap engine come from [Swaptopia](https://gitlab.com/ark-bitcoin/labs/swaptopia), also MIT. See [swaps/LICENSE-swaptopia](swaps/LICENSE-swaptopia).
