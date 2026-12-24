# Medusa Wallet

![Hero](hero.png)

A Bitcoin Lightning wallet for Android, on top of
[LNbits](https://github.com/lnbits/lnbits). Use it with the Medusa server or
with your own.

- Send to invoices, Lightning addresses, LNURLs and Bitcoin addresses: paste,
  scan or pick a contact
- Receive with a Lightning address or an invoice
- Swap between Lightning and on-chain on the phone, with
  [Bark](https://second.tech), without handing the sats to a swap service
- Several wallets per account, full history, fiat values in 32 currencies
- PIN and biometric lock, hidden balance, encrypted storage
- English and Portuguese

![The splash, the wallet, its activity and the bridge](docs/screens.png)

## Install

Download the APK from the
[latest release](https://github.com/Psycarlo/medusa-wallet/releases/latest) or
get it from [Zapstore](https://zapstore.dev). Each release has the SHA-256 of
its APK.

## Development

### Requirements

- Node, in the version of [.node-version](.node-version)
- pnpm 12
- Android Studio, with JDK 17

### Run

```bash
pnpm install
pnpm android
```

The `android` and `ios` folders are generated from `app.json` by
[prebuild](https://docs.expo.dev/workflow/continuous-native-generation/) and
are not committed. Run `npx expo prebuild --clean` after changing native config
or dependencies.

On Windows the generated C++ paths can go over the limit of 260 characters.
Clone the repository into a short path, such as `C:\dev`.

### Check

```bash
pnpm type-check
pnpm test:unit
pnpm lint
pnpm format
pnpm dead-code
```

`pnpm test:int` calls the real price API, so it fails when the API is down.

[docs/swap-tests.md](docs/swap-tests.md) explains how swaps are tested before a
release.

### Architecture

[AGENTS.md](AGENTS.md) describes the project layout, the checks CI runs, the
state machines in `machines/` and how swaps work.

The app works with the React Query
[dev tools](https://docs.expo.dev/debugging/devtools-plugins/#react-query).

## License

Released under the **MIT** license. See the [LICENSE](LICENSE) file for details.

Parts of the swap engine come from
[Swaptopia](https://gitlab.com/ark-bitcoin/labs/swaptopia), also MIT. See
[swaps/LICENSE-swaptopia](swaps/LICENSE-swaptopia).
