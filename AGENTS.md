# Agent Guide

Medusa is a React Native (Expo, expo-router) Lightning wallet on top of LNbits.
This file is the short version of what you need before changing it.

## Commands

| Command           | What it does                                 |
| ----------------- | -------------------------------------------- |
| `pnpm type-check` | TypeScript, no emit                          |
| `pnpm test:unit`  | Jest unit tests and swap simulation, offline |
| `pnpm test:int`   | Jest tests that call the real APIs           |
| `pnpm lint`       | oxlint (includes the React Compiler rules)   |
| `pnpm format`     | oxfmt check, `pnpm format:fix` to write      |
| `pnpm dead-code`  | knip: unused files, exports and dependencies |

CI runs all of them on every pull request, except `test:int`, which runs once a
day so an outage does not block a pull request. It also fails on `TODO`
comments: the only one allowed is about the price API, in `api/medusa.ts`.

## Layout

- `app/` screens, one file per route (expo-router). `(session)/` holds
  everything that needs an unlocked session, guarded in `app/_layout.tsx`
- `machines/` state machines: pure TypeScript, no React or native imports
- `store/` zustand stores persisted in encrypted MMKV
- `storage/` MMKV, secure storage and what is kept there
- `hooks/` React hooks, `hooks/query` and `hooks/mutation` for TanStack Query
- `components/` shared UI (`M` prefix) and the parts of big screens in folders,
  `layouts/` stacks and page layouts
- `styles/` colors, spacing, type and motion. Screens never use raw values
- `api/` HTTP and websocket clients, validated with the zod `schemas/`
- `swaps/` swap engine and the wallet behind it
- `utils/` pure helpers, `config/` constants
- `locales/` `en.json` and `pt.json`: every key goes in both
- `scripts/` run by hand, their output is committed
- `docs/` how to test swaps before a release
- `tests/unit` mirrors the folders above, `tests/helpers` has what tests share,
  `tests/regtest` runs real swaps with worthless coins
- `plugins/` changes to the native projects that `prebuild` generates

## State machines

Anything that moves between a fixed set of modes lives in `machines/`. Each
file starts with a diagram of its states and transitions.

| Machine       | States                                                                                    | Driven by                                            |
| ------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `session.ts`  | `onboarding`, `signedOut`, `signedIn`, `locked`                                           | `store/auth.ts`, `hooks/useAppLock.ts`               |
| `appLock.ts`  | `none`, `pin`, `pinAndBiometric`                                                          | `store/settings.ts`                                  |
| `pinEntry.ts` | `entering`, `checking`, `rejected`, `accepted`                                            | `hooks/usePinEntry.ts` (every screen with a PIN pad) |
| `pinSetup.ts` | `verify`, `create`, `confirm`, `done`                                                     | `app/(session)/pin.tsx`                              |
| `receive.ts`  | `address`, `empty`, `invoice`, `paid`                                                     | `app/(session)/receive.tsx`                          |
| `send.ts`     | `amount`, `review`, `paying`, `paid`, `pending`, `failed`                                 | `components/pay/PayFlow.tsx`                         |
| `swap.ts`     | `created`, `paying`, `claiming`, `depositing`, `boarding`, `sending`, `done`, `cancelled` | `swaps/engine.ts`, saved in `store/swaps.ts`         |

Rules these follow, and new state should too:

- One value per machine. Never two booleans that can disagree
  (`pinEnabled` + `biometricEnabled`, `firstTime` + `loggedOut`).
- State only changes through the machine's transition function or reducer.
  Events that are not allowed in the current state are ignored, not thrown.
- Derive what can be derived (`isSignedIn(status)`, `getReceiveRequest(state)`)
  instead of storing a copy that has to be kept in sync.
- Machines stay pure so they can be tested without mocks
  (`tests/unit/machines`).
- Server state belongs to TanStack Query (`isPending`, `isError`), not to a
  hand-written machine.
- Without a connection requests fail (`networkMode: 'always'`). Never let one
  wait for the connection: a payment would go out long after the user gave up.

## Swaps

Swaps move real sats without anybody to ask for help. The phone holds a small
Ark wallet (Bark) that is filled by one side and pays the other.

- `swaps/engine.ts` runs `machines/swap.ts`. It only knows the interfaces of
  `swaps/types.ts`, so the simulation can replace the network.
- `swaps/bark.ts` is the only file that imports the SDK. `swaps/lnbits.ts` is
  the side of the user's wallet.
- `swaps/wallet.ts` owns the phrase and the folder of the swap wallet. Only a
  restore replaces a phrase, and it keeps the old one. The folder is only
  deleted when there are no sats in it.
- Save before acting. After a crash or an unclear answer, ask what happened to
  the payment instead of repeating it.
- LNbits does not answer a payment until it settles. Never wait for it.
- A change here needs the simulation (`pnpm test:unit`) and the lists in
  [docs/swap-tests.md](docs/swap-tests.md). So does an update of the SDK, whose
  version is pinned.

## Persisted state

Every store in `store/` with `persist` is written to disk on real devices.
Changing its shape requires bumping `version`, extending `migrate` and adding a
rehydration test in `tests/unit/store`.

The storage is encrypted with a key that lives in `expo-secure-store`. Even so,
the PIN and the swap phrase never go in these stores: they are only in
`expo-secure-store` (`storage/secure.ts`).

## Motion and touch

- Timings and springs come from `Motion` (`styles/motion.ts`), and all of them
  follow the setting of the phone to reduce motion. Animate `transform` and
  `opacity` whenever they are enough.
- Things appear with `MAppear`, steps of a task change inside `MStep`, and
  `MResult` with `fresh` says how something ended. No `entering` animations:
  one that is interrupted can stay in its first frame.
- Money that arrives or leaves is light: `utils/light.ts` decides where each
  grain is, `MLight` draws it over the app and `MResult` plays it. Only for
  payments and swaps that ended well, so it stays special. The splash has the
  same jellyfish (`utils/jellyfish.ts`).
- What was copied or saved is said by the button itself: its icon becomes a
  check that is drawn (`doneText` and `done` of `MButton`, `MChangingIcon`).
- How the screens move on Android is in `plugins/withScreenTransitions.js`,
  which needs a new native build.
- A worklet can only use functions that are defined above it.
- Vibrations come from `utils/haptics.ts`. `MButton`, `MChip`, switches, toasts
  and a `fresh` result already have theirs: do not add another one. Opening a
  screen from a row has none.
- What is loading takes the space of what comes, so nothing moves.

## Texts

Components take texts from the `useT` hook, so they follow the language. `t`
from `@/locales` is for code outside React, and the linter enforces it. Keys are
typed: a wrong one does not compile.
