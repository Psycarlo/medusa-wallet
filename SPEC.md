# Medusa Wallet v1.0.0

Plan for the first stable release. There is no deadline: v1.0.0 ships when
everything below is done.

Medusa stays what it is: a Lightning wallet on top of LNbits, dark, orange, with
a jellyfish. v1.0.0 makes it feel premium, fixes what is broken, replaces the
server-side swaps with swaps that run on the phone through Bark, and leaves a
smaller codebase than v0.3.0.

Findings are marked **ran** (tested during the investigation on 2026-12-23) or
**read** (found by reading code, not reproduced on a device).

## 1. Fix before anything else

These affect users of v0.3.0 today and do not need an app release.

1. **The price API stopped collecting on 2026-12-11 19:36 UTC** (ran).
   `api.medusa.bz` still answers 200, but every request for a later time returns
   that old price and the app rejects it. The LNbits server only has rates for
   USD, EUR, GBP, CAD and BRL, so the other 27 currencies show no fiat value,
   and no payment since then gets a historical value. The history also has at
   least one gap (around 2026-09-24) and starts on 2025-01-09. The collector on
   the server needs a restart and an alert.
2. **Swaps are down** (ran). The server no longer has the extension that v0.3.0
   used. That integration is gone for good and all its code is deleted.
3. **The website still sells a Buy feature** (read). The separate
   `medusa-website` repo mentions it in `src/pages/index.astro`,
   `src/components/PhoneMockup.vue` and `src/components/FaqAccordion.vue`.

## 2. Decisions

| Topic         | Decision                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------ |
| Swaps         | Bark swaps ship in v1.0.0, backed by the test plan in section 8. The old swap code is deleted          |
| Swap limits   | The server's own limits only, read at runtime. No extra Medusa cap and no remote stop switch           |
| Swap phrase   | Created quietly on the first swap. Backup is asked for when it matters                                 |
| Auto swaps    | Removed. Replaced by a balance reminder that opens a filled-in swap                                    |
| Navigation    | Floating pill (Wallet, Bridge, Settings) plus a separate round Scan button                             |
| Splash        | Glowing plankton gathers into the jellyfish, which pulses and swims up into the "Medusa" word          |
| Colors        | Brand colors stay. Muted and error text get lighter, orange buttons get near-black text                |
| Lint, format  | oxlint and oxfmt replace ESLint and Prettier                                                           |
| Extra scope   | Better payment support, full history, hidden balance and share, contacts                               |
| Input parsing | `bitcoin-decoder`                                                                                      |
| Price API     | Stays as it is, credentials included, with one `TODO` in the code. Must work and have a fallback       |
| Channels      | GitHub APK and Zapstore                                                                                |
| License       | MIT                                                                                                    |
| Deadline      | None. v1.0.0 waits until the whole plan is done, the mainnet swap list included                        |
| Expo          | SDK 58.1. SDK 59 is in beta and planned for early January, so it waits for v1.1                        |
| Web target    | Dropped. Secure storage and storage encryption do not work on web, and the app was never shipped there |

## 3. Your list, and where it is handled

| #   | Request                        | Where                                                    |
| --- | ------------------------------ | -------------------------------------------------------- |
| 1   | Modern, clean, premium UI      | Section 6                                                |
| 2   | Splash                         | Section 6.4                                              |
| 3   | Dependencies and Expo SDK      | Section 4                                                |
| 4   | Dev dependencies, format, lint | Section 4                                                |
| 5   | Better dependencies            | Section 4.2                                              |
| 6   | pnpm 12                        | Section 4.1                                              |
| 7   | Bugs                           | Section 9                                                |
| 8   | APIs                           | Sections 1 and 10                                        |
| 9   | UX                             | Sections 6 and 7                                         |
| 10  | No Buy button                  | Done in the app (ran, no trace left). Website: section 1 |
| 11  | Floating navigation            | Section 6.3                                              |
| 12  | No TODOs left                  | Section 11.1                                             |
| 13  | Duplicate and dead code        | Sections 11.2 and 11.3                                   |

## 4. Tooling and dependencies

This was tried on a throwaway copy of the repo (ran). With Expo 58.1.5, React
Native 0.88.2, TypeScript 7.1.2, pnpm 12.30.1 and Skia, the type-check passes,
all 113 unit tests pass and the Android bundle builds. With the Bark SDK and
`bitcoin-decoder` added, it still installs and bundles; the JavaScript grows
from 6.9 to 8.4 MB. A native build was not tried.

### 4.1 pnpm 12

- `packageManager` becomes `pnpm@12.30.1` (from 9.3.0).
- `.npmrc` is replaced by `pnpm-workspace.yaml` with `nodeLinker: hoisted`.
- pnpm 12 fails the install until every build script is allowed or denied. The
  list that works: `@shopify/react-native-skia`, `@secondts/bark-react-native`
  and `unrs-resolver` allowed, `@parcel/watcher` denied.
- pnpm 12 holds back freshly published packages and writes exceptions to
  `minimumReleaseAgeExclude`. Keep that list short and review it in PRs.

### 4.2 Packages

| Change  | Package                                                                                                | Why                                                                                 |
| ------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Update  | Expo 58.1.5 and all its pins, the rest to latest, except `@babel/core` which stays on 7                | `expo-doctor` reports 15 packages behind                                            |
| Update  | TypeScript 6.0 to 7.1                                                                                  | Works today. ESLint does not run on it, which settles the lint choice               |
| Replace | ESLint, Prettier and plugins with oxlint and oxfmt                                                     | Faster, React Compiler rules built in, same tools as ARVI                           |
| Add     | `@secondts/bark-react-native`                                                                          | Swaps                                                                               |
| Add     | `@shopify/react-native-skia`                                                                           | Splash                                                                              |
| Add     | `bitcoin-decoder`                                                                                      | Replaces `utils/bolt11.ts`, `utils/bech32.ts` and the parsing in `utils/invoice.ts` |
| Add     | `expo-localization`                                                                                    | The app always starts in English today                                              |
| Add     | `expo-file-system`, `expo-screen-capture`, `knip`                                                      | Bark data folder, no screenshots of the phrase, dead code check                     |
| Remove  | `react-timeago`                                                                                        | A small hook does the same                                                          |
| Remove  | `react-native-tab-view`, `react-native-pager-view`                                                     | Only used by the top tabs of the Bridge, which go away with auto swaps              |
| Remove  | `react-dom`, `react-native-web`, `@expo/metro-runtime`                                                 | No web target                                                                       |
| Remove  | `immer`                                                                                                | Few uses, plain updates are enough                                                  |
| Keep    | MMKV, zustand, TanStack Query, zod, FlashList, gorhom bottom sheet, sonner-native, i18n-js, qrcode-svg | Popular, maintained, and no alternative is clearly better                           |

Notes:

- `oxfmt --migrate=prettier` keeps the current style. The real difference is
  only 3 files. On Windows it reports every file because of CRLF line endings,
  so add `.gitattributes` with `* text=auto eol=lf` in the same commit.
- `pnpm audit --prod` on the updated tree lists 51 advisories, 2 critical. The
  critical ones (`shell-quote`, `cross-spawn`) come from the Expo CLI and React
  Native dev tools, which are not in the APK. Add `overrides` where a patched
  version fits, and write down the rest.
- Enable `experiments.reactCompiler` and then remove manual `memo`, `useMemo`
  and `useCallback`.
- Bark ships four CPU builds, 30.6 MB in total. The release APK should contain
  `arm64-v8a` and `armeabi-v7a` only, about 15 MB of Bark. x86 stays in
  development builds for the emulator. `eas.json` passes the list to Gradle.

### 4.3 CI

- Jobs run in parallel: types, lint and format, unit tests, knip.
- API tests move to a daily scheduled job plus manual runs, so an outage does
  not block a pull request.
- `tests/unit/utils/wallet.ts` has never run because its name lacks `.test`.
  Rename it, and make CI fail on test files with a wrong name.

## 5. Security and app shell

1. **Encrypt local storage.** The access token and the wallet `adminkey` (which
   can spend) are stored as plain text in MMKV (read). This also breaks the rule
   in `AGENTS.md`. Create a random key in `expo-secure-store` and copy the values
   one by one to an encrypted storage, then delete the old one. MMKV's
   `importAllFrom` can't be used: its values are gone with the file they came
   from. Users stay signed in.
2. **Turn off Android backup** (`android.allowBackup: false`), so none of this
   reaches a cloud backup.
3. **Guard every screen while locked.** Only the tabs check the session, and
   `locked` counts as signed in. A `medusa://settings` link may open a screen
   behind the lock (read, needs a device test). Use a root `Stack` with
   `Stack.Protected`, driven by the session machine.
4. **Use a root `Stack` instead of `Slot`.** `Slot` renders only the focused
   group, so opening Receive destroys Home: scroll position is lost, sockets
   reopen, and there are no native transitions. One change fixes all of it.
5. **Only accept strong biometrics.** Weak face unlock is accepted today.
6. **Sign out properly.** Ask first, clear the query cache and the PIN, and warn
   when a swap is running or sats are still on the phone. Signing out never
   deletes the swap wallet.
7. **Error boundary** around the app, with a restart button and no secrets in
   the message.

Done when: an upgrade from the v0.3.0 APK keeps the session, wallets, PIN and
colors; the raw storage file contains no key or token; and no deep link shows a
wallet screen while locked.

## 6. Design

Keep the font (Outfit), the palette, the wallet card gradients and the sea
theme. Change spacing, depth, hierarchy and motion.

### 6.1 Tokens

Everything below lives in `styles/`, and no screen uses raw values.

- **Spacing:** 4, 8, 12, 16, 24, 32, 48.
- **Radius:** 12 for inputs and buttons, 20 for cards, 28 for sheets, full for
  the navigation. Today everything is 8.
- **Surfaces:** `#0A0A0A` background, `#151515` card, `#1E1E1E` raised, each with
  a one pixel light border at 6% opacity instead of shadows.
- **Type:** five sizes. Balances and amounts use tabular numbers, which Outfit
  supports, so digits do not jump.
- **Motion:** two springs (one quick, one soft) and one 200 ms fade. All of them
  respect Reduce Motion.

Text colors, with contrast measured on the real backgrounds:

| Use                   | Today                | v1.0.0    | Contrast   |
| --------------------- | -------------------- | --------- | ---------- |
| Muted text            | `#696969`            | `#8A8A8A` | 3.6 to 5.7 |
| Error text            | `#C80000`            | `#FF5A5A` | 3.3 to 6.5 |
| Text on orange button | white                | `#0A0A0A` | 2.3 to 8.6 |
| Orange, backgrounds   | `#F7931A`, `#0A0A0A` | no change | 8.6        |

### 6.2 Screens

- **Home:** large balance with a small fiat line, tap to hide. Wallet cards keep
  their gradients with more air. Recent payments below, grouped by day. Real
  empty, offline and error states; today it only shows a skeleton.
- **Receive:** QR first, with the logo in it, amount as an option, Copy and
  Share. Clear moment when the payment lands.
- **Send:** one input for paste, scan, contact or typing. Then amount, then a
  review step with fee, then the result.
- **Camera:** works on every screen size (it has a fixed 368 px offset today),
  has a torch button, and opens system settings when permission was denied for
  good.
- **Settings:** grouped list on its own tab. Sheets share one component.
- **PIN, sign in, sign up, intro:** same content, new tokens. The four sea icons
  of the PIN stay.
- **Everywhere:** icon buttons get labels and a 44 px touch area, `Pressable`
  with a small press animation replaces `Touchable*`, and light haptics confirm
  actions.

### 6.3 Floating navigation

```text
   ╭───────────────────────────────────╮  ╭──────╮
   │  ( ⚡ Wallet )   ⇄        ⚙       │  │  ⌗   │
   ╰───────────────────────────────────╯  ╰──────╯
```

- The pill floats 12 px above the safe area, is 64 px high, and has the card
  surface with a thin border. Scan is a separate 64 px orange circle.
- An orange blob slides behind the active tab with a soft spring. It stretches
  on the way, like a jellyfish, and settles. The active tab shows its label.
- Tabs keep their state. Content fades into the background behind the bar, and
  one hook gives lists the right bottom padding.
- The bar hides with the keyboard and on pushed screens.
- With Reduce Motion the blob fades instead of sliding.
- Screen readers see real tabs with a selected state.
- It must look right with two tabs, in case Bridge has to be hidden.

### 6.4 Splash

Skia, inspired by ARVI's structure (particles, a clock on the UI thread, pure
and tested timing math), with Medusa's own story.

| Time            | What happens                                                              |
| --------------- | ------------------------------------------------------------------------- |
| 0               | Native splash is plain `#0A0A0A` and hands over once the overlay is drawn |
| 0 to 900 ms     | About 2,000 glowing orange grains drift in and gather into the jellyfish  |
| 900 to 1500 ms  | It pulses twice; the bell contracts and the glow rises                    |
| 1500 to 2000 ms | It swims up and sheds light that forms the word "Medusa"                  |
| then            | Holds at least 300 ms and until the first screen is ready, then fades out |

- The app starts underneath, so the splash never slows it down.
- Grain positions are sampled from the logo by a script and committed.
- A tap skips to the end. Reduce Motion shows logo and word with a short fade.
- **With the lock on**, the wallet must never be visible. Today the fingerprint
  prompt opens while the splash is up; the new order is splash, lock screen,
  then prompt.
- Only on cold start.

Done when: no visible gap between native and animated splash, smooth on a
mid-range Android phone, and correct in all four cases (signed out, signed in,
PIN, PIN with biometrics).

## 7. Payments and other features

### 7.1 Reading what the user pastes or scans

One function, `parseDestination(input)`, on top of `bitcoin-decoder` 0.11.0.
Tested with 16 kinds of input (ran). It handles invoices, addresses with
checksum (today only a regex), `bitcoin:` links and combined QR codes. Five
kinds fail and need a small step in front, or a fix in the library itself:

- `lightning:` followed by a Lightning address
- `lightning:` followed by an LNURL
- `lnurlp://` links
- web links with `?lightning=LNURL…`
- text with spaces or line breaks around it

The library contacts the server for Lightning addresses and LNURLs. Call it when
the user confirms or scans, not on every key press.

### 7.2 Paying

- Invoices without an amount can't be paid: LNbits 1.7.1 refuses them. The app
  recognizes them and says what to ask for instead.
- Combined `bitcoin:` codes use the Lightning part, unless it is an invoice
  without an amount. An address alone opens the swap to on-chain, already filled
  in.
- `lightning:` and `lnurlp:` links from other apps open Send.
- **Max** leaves room for routing, using the LNbits fee reserve endpoint. The
  "not enough balance" check includes fees as well.
- A payment that times out is shown as pending and checked by its hash. It is
  never shown as failed while it may still go through.
- Before paying, LNbits is asked about the hash. If it can't be reached nothing
  was sent, and the app can say so.
- A payment that ends after its screen was closed is told in a notice, and
  failed ones stay in the history.
- The message or link that comes with an LNURL payment is saved with it, on the
  server.

### 7.3 Full history

Today only the latest 20 payments per wallet can be seen. Use the paginated
LNbits endpoint with an infinite query, search by note, and filter by direction,
wallet and date.

### 7.4 Hidden balance, share, contacts

- Tapping the balance hides all amounts on Home and in the history. Remembered.
- Share for addresses and invoices on Receive.
- Contacts are a name and a Lightning address, stored encrypted on the phone.
  They can be saved from a finished payment and picked in Send.

## 8. Swaps with Bark

### 8.1 How it works

The phone holds a small Bark wallet that is used only as the swap engine. Nobody
else holds the sats during a swap, and it works with any LNbits server.
[Swaptopia](https://gitlab.com/ark-bitcoin/labs/swaptopia) (MIT) already does
this in a browser. The React Native SDK 0.30.1 has every call its engine needs
and bundles with the app. Swaps were made with it on regtest (section 8.5).

**Lightning to on-chain**

1. Bark creates an invoice for the amount.
2. LNbits pays it from the chosen wallet.
3. Bark claims the payment and sends everything to the user's address.

**On-chain to Lightning**

1. The app shows a deposit address and QR code.
2. Bark boards the deposit. This needs 6 confirmations, about an hour.
3. The app now knows the exact amount after fees, creates an LNbits invoice for
   it, and Bark pays it. The user does nothing.

One detail decides whether the first direction works: LNbits does not answer the
payment request until Bark has claimed. **The app must not wait for that answer.**
It sends the request, claims in parallel, and asks LNbits about the payment by
its hash.

### 8.2 Structure

- `machines/swap.ts`: pure states and transitions, as `AGENTS.md` asks.

  ```text
  to on-chain:   created → paying → claiming → sending → done
  to Lightning:  depositing → boarding → sending → done
  from the phone:                         sending → done
  nothing moved: created, paying, claiming, depositing → cancelled
  ```

  When the user has to decide (the fee went up, nothing can be sent), the swap
  stays in `sending` with a `problem`. The payout can be sent somewhere else, or
  the sats can stay on the phone, at any moment in which nothing is moving.

- `swaps/engine.ts`: runs the machine. Knows only two interfaces, one for Bark
  and one for LNbits, so tests can replace both.
- `swaps/bark.ts`: the only file that imports the SDK.
- `store/swaps.ts`: saved, encrypted, versioned swap records.

Port the engine rules from Swaptopia with its license notice instead of
inventing them again.

### 8.3 Rules that protect money

1. Save before acting. Invoice and payment hash are on disk before any payment.
2. Never pay twice. Before a retry, ask Bark or LNbits what happened to that
   hash. If the answer is unclear, wait and say so.
3. Never show "done" before the other side confirms it.
4. Every sat is accounted for: deposit = payout + fees + sats still on the phone.
5. One swap at a time. It resumes after a crash, a reboot or days offline.
6. Never create a new phrase over an existing one, and never delete the Bark
   data folder except through one function with a confirmation. Restoring a
   phrase needs an empty wallet and keeps the phrase that it replaces, because
   somebody may still pay to an old deposit address.
7. Limits come from the server: minimum (50,000 sats today), maximum (0.1 BTC
   today) and the Lightning receive limit. Nothing is hard-coded.
8. A Bark SDK update needs the full regtest run, including opening a wallet
   made by the previous version.

### 8.4 What the user sees

- One Bridge screen with a direction switch, amount, wallet and address.
- A quote with every fee and the amount that arrives. Warn above 3% in fees.
- A progress screen with plain steps. It says whether the app can be closed:
  not while sending to on-chain, which takes seconds; yes while a deposit
  confirms, but the app has to be opened again to finish.
- Deposits that are too small, too large or late are explained, and the swap
  continues with what arrived.
- **Sats still on the phone** show as a card in Bridge: send to my wallet, or to
  an address. Home shows them too, and also the swap that is running.
- **Backup** is requested before the first swap to Lightning, and whenever sats
  stay on the phone. The app asks for three of the words before it takes them as
  saved. They can be seen in Settings after PIN or biometrics, and a phrase can
  be restored there.
- **Reminder:** the user sets a balance limit. Above it, Home shows a card that
  opens a filled-in swap. It is shown in the app only, no push notifications.

Sats on the phone expire if nobody refreshes them. Every sync books a refresh on
the server, which runs with the app closed. This must be proven in the tests.

### 8.5 Tests: being sure it works on mainnet

| Level         | What                                                    | When                                   |
| ------------- | ------------------------------------------------------- | -------------------------------------- |
| 1. Unit       | Machine, limits, quotes, saved records                  | Every PR                               |
| 2. Simulation | Real engine against simulated Bark and LNbits           | Every PR                               |
| 3. Regtest    | Real app, real Ark server, real LNbits, worthless coins | Changes in swaps, SDK updates, release |
| 4. Signet     | Real phone against Second's public test server          | Before release                         |
| 5. Mainnet    | Real phone, real sats, the exact release APK            | Release gate                           |

**Level 2, simulation.** The simulated wallets lock sats, keep records, lose
connections and settle late. A driver runs at least 2,000 random sequences of
app kills, timeouts, retries and strange deposits on a fake clock, then checks
rules 1 to 4. A failure prints its seed so it can be replayed. To prove the test
is worth something, removing the "never pay twice" check must make it fail.

**Level 3, regtest.** Swaptopia's Docker stack (bitcoind, Ark server with
mainnet fees and limits, two Lightning nodes) plus an LNbits 1.7.1 container on
one of the nodes. `tests/regtest/swaps.mjs` runs the swaps in the app on an
emulator and closes it at the worst moments, the rest is done by hand. Results
are read from the nodes and LNbits, not only from the screen.

| Scenario                                                   | Must end with                                       |
| ---------------------------------------------------------- | --------------------------------------------------- |
| Normal swap, both directions                               | Paid once, sats add up                              |
| App killed at every stage, then reopened                   | Resumes and pays once                               |
| App killed after LNbits paid, reopened in time             | Claims and finishes                                 |
| Same, but reopened after the server gave up                | LNbits balance is back, swap says it did not happen |
| Network lost during a payment                              | Waits, no second payment                            |
| Deposit below the minimum, then topped up                  | Explains, then continues                            |
| Deposit larger or smaller than typed                       | Invoice matches what arrived                        |
| Deposit above the maximum                                  | Swaps the maximum, the rest stays visible           |
| Second deposit after the swap finished                     | Shows up as sats on the phone                       |
| Deposit replaced by another transaction                    | Goes back to waiting                                |
| LNbits down when the payout is due                         | Waits and finishes later                            |
| LNbits cannot route the payment                            | Clear error, nothing lost                           |
| Phone locked, or user signs out, during a swap             | Nothing lost, resumes                               |
| Phrase restored on a clean install                         | Sats are back                                       |
| Sats left on the phone past their refresh time, app closed | Still there                                         |
| Wallet and running swap from the previous version          | Opens and continues                                 |

**Level 5, mainnet.** Run by hand with the signed release candidate. Every run is
written to `docs/swap-canary.md` with txids, fees and time taken.

- 10 swaps in a row in each direction, from the minimum up to 1,000,000 sats.
- One swap in each direction close to the largest amount the server and the
  LNbits node can carry, because there is no Medusa cap.
- App killed mid-swap in each direction.
- Phone in airplane mode mid-swap in each direction.
- Phrase restored on a second phone while a deposit is confirmed.
- Sats left on the phone, app closed for 4 days (boarded sats last 3 days by
  default), then opened.

**Gate:** every item passes on the same APK and every sat is explained. Any
swap-related fix restarts the list.

## 9. Bugs

| #   | Bug                                                                                                                                                   | Source | Level  |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ |
| B1  | Fiat values missing since 2026-12-11 (section 1)                                                                                                      | ran    | High   |
| B2  | Keys and token stored as plain text (section 5)                                                                                                       | read   | High   |
| B3  | Screens may open behind the lock through a link (section 5)                                                                                           | read   | High   |
| B4  | Root `Slot` destroys Home on every navigation (section 5)                                                                                             | read   | High   |
| B5  | Swap amount is copied with the phone's number format; in Portuguese or German "25.000" gets pasted as 25 (`swaps.tsx:174`)                            | read   | High   |
| B6  | Errors are swallowed in `createWallet`, `updateWalletName` and `createInvoice`; New wallet shows nothing on failure, rename goes back before it knows | read   | High   |
| B7  | Payment sockets close on every refetch and never reconnect after a drop or background; `wss` is forced on `http` servers                              | read   | Medium |
| B8  | Any URL that answers 200 is accepted as an LNbits server. Check `/api/v1/health` instead, and add `https://` when missing                             | read   | Medium |
| B9  | Schemas disagree with the server: `username` and paylink `lnurl` can be null, and one null empties the whole list                                     | read   | Medium |
| B10 | New swaps and deleted auto swaps do not refresh the list (goes away with the old swap code)                                                           | read   | Medium |
| B11 | Fiat rate loads only on Home, so other screens show old values or none                                                                                | read   | Medium |
| B12 | Denied camera permission leaves a dead end                                                                                                            | read   | Medium |
| B13 | Numbers follow the phone language while dates follow the app language                                                                                 | read   | Medium |
| B14 | English text in the Portuguese app: Download, sats!, Mempool, Auto, Min, Max, and all sign in and sign up errors                                      | read   | Medium |
| B15 | Price snapshots grow forever, and every new one rewrites the whole file                                                                               | read   | Low    |
| B16 | Signing out loses the wallet colors                                                                                                                   | read   | Low    |

Every fix gets a test when it can be tested without a device.

## 10. APIs

| Service          | State on 2026-12-23                                    | Work                                                                                    |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| LNbits server    | Up, 1.7.1, the latest version                          | One `request(schema)` helper, fixed schemas, new endpoints for history, status and fees |
| LNbits addresses | Up                                                     | None                                                                                    |
| Price API        | Up, but data stopped on 2026-12-11                     | Restart the collector. Fall back to mempool.space                                       |
| mempool.space    | Up. Has current and historical prices for 7 currencies | Use as fallback for USD, EUR, GBP, CAD, CHF, AUD and JPY                                |
| Bark, Ark server | Not tested                                             | Section 8                                                                               |
| GitHub releases  | Up                                                     | The update message opens the GitHub release                                             |

Register, pay, create invoices and live payment updates need an account. They
were tried against an LNbits of our own with the same version (section 8.5).
A scheduled test against the real server has to wait for a test account.

The current price test asks for one date in 2025, which is why it stayed green.
Add a check that the newest price is less than an hour old, and run it daily.

The price API password is in the source code of a public repo. It stays for
v1.0.0, as decided. It only protects public prices, but anyone can use up the
service with it. Marked with one `TODO` in `api/medusa.ts` for v1.1.

## 11. Cleanup

### 11.1 TODOs

| Where                                                  | What to do                                                     |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| `api/lnaddress.ts:29,30`                               | Goes away with `parseDestination`                              |
| `api/lnbits.ts:275`, `:374`                            | Use the paginated endpoint and the lookup by hash              |
| `wallet/[id]/settings/index.tsx:27-30`                 | Rename and color through the API, server data out of zustand   |
| `swaps.tsx:94`, Bridge `index.tsx:257`, `auto.tsx:210` | Deleted with the old swaps; shared amount sheet                |
| `signin.tsx:40`, `signup.tsx:41`                       | Translate the errors                                           |
| `MNumPad.tsx:53`                                       | The code looks right. Check on a device and remove the comment |

One `TODO` is allowed at the end, the price API one. CI fails on any other.

### 11.2 Dead code

Found with knip and a check of the translations (ran):

- `index.js`, `MSelectButton`, `MTransactionList`, `ChevronsUpDown`,
  `schemas/mempool.ts`
- commented-out blocks in Home and in the wallet screen
- all old swap code: schemas, hooks, screens, `MSwapCard`, `utils/swap.ts`,
  strings
- 23 unused translation keys, such as `confirmSend`, `selectReceiver*`,
  `selectRecipient*`, `noteToSelf`, `faceId`, `memo`
- unused exports, such as `PayInvoiceSchema` and `getPricesAt`

knip then runs in CI so it stays clean.

### 11.3 Duplicate code

| Today                                                    | Becomes           |
| -------------------------------------------------------- | ----------------- |
| The same error parsing about 12 times in `api/lnbits.ts` | `request(schema)` |
| Amount sheet in four screens                             | `MAmountSheet`    |
| Wallet picker in several screens                         | `MWalletPicker`   |
| Three sheets for unit, currency and language             | `MSelectSheet`    |
| Three PIN screens                                        | One layout        |
| 12 hand-written number pad keys                          | A list            |
| Sign in and sign up layout                               | One layout        |
| Three ways to find the default wallet                    | One function      |
| Amount with fiat value, repeated                         | `MAmount`         |

`AGENTS.md` is updated with the swap machine, the `swaps/` folder and the new
commands.

## 12. Order of work

Every phase leaves the app working.

| Phase                    | Content                                                               | Done when                                                                             |
| ------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 0. Tooling               | Section 4                                                             | CI is green, and a release APK built with the new versions runs on a phone            |
| 1. Bark trial            | Smallest possible screen: open wallet, board, receive, send on signet | Works in a release APK on a real phone. Decides early whether section 8 stands        |
| 2. Security and shell    | Section 5                                                             | The checks in section 5 pass                                                          |
| 3. API and bugs          | Sections 9 and 10                                                     | Every bug is closed or moved to section 15 with a reason                              |
| 4. Design and navigation | Sections 6.1 to 6.3                                                   | Every screen checked on a small and a large phone, in both languages, with large text |
| 5. Splash                | Section 6.4                                                           | The checks in section 6.4 pass                                                        |
| 6. Features              | Section 7                                                             | Each input kind has a test, and an old payment can be found                           |
| 7. Swaps                 | Section 8                                                             | Levels 1 to 4 pass                                                                    |
| 8. Release               | Sections 11 and 13                                                    | Level 5 passes on the final APK                                                       |

Phase 1 comes early on purpose: it is the biggest unknown. The swap engine and
its simulation (levels 1 and 2) can be built while phases 2 to 6 go on.

## 13. Release

- [ ] Version 1.0.0, `versionCode` 4, signed with the same key as v0.3.0
- [ ] `eas.json` reduced to development, preview and production, APK only
- [ ] Upgrade from v0.3.0 tested on a real phone
- [ ] Changelog, including the three commits after v0.3.0 that it misses, and
      the removal of Buy and auto swaps
- [x] README, banner and screenshots with the new design
- [ ] Website updated, Buy removed
- [ ] GitHub release with the APK and its SHA-256
- [ ] Zapstore listing with new screenshots
- [ ] Mainnet swap list complete (section 8.5)

## 14. Risks

| Risk                                                       | What we do about it                                                                                                                                           |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Bark SDK is young (0.x) and may change or break        | Exact version pinned, one file imports it, full regtest run for each update                                                                                   |
| No Medusa cap means a bug can cost up to 0.1 BTC per swap  | Simulation, and a mainnet gate that includes a large swap                                                                                                     |
| Updates reach users slowly without an app store            | Same as above                                                                                                                                                 |
| The LNbits node cannot route large swaps to the Ark server | Tested in the mainnet list, clear error in the app                                                                                                            |
| The phone is lost while a deposit confirms                 | Backup is requested before the first deposit                                                                                                                  |
| The Ark server is down for a long time                     | The SDK can move sats on-chain without the server, but it is slow, costs fees and needs the data on the phone. Try it in phase 1, then decide how to offer it |
| Encrypting storage signs users out                         | Upgrade test from the real v0.3.0 APK                                                                                                                         |

## 15. Later

- Expo SDK 59
- Price API without a password
- Paying BOLT12 offers
- Export history as CSV
- More languages
- LNbits two-factor sign in and account deletion
- Home screen widget with a receive code
- iOS release

## 16. Open question

Who restarts the price collector on `api.medusa.bz`, and when? The app gets a
fallback for the main currencies, but the other 24 depend on it.
