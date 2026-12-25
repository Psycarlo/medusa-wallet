# How swaps are tested

A bug here loses somebody's sats, so swaps go through five levels. The first two
run on every pull request. The others are run by hand.

| Level         | What it proves                                            | When                                    |
| ------------- | --------------------------------------------------------- | --------------------------------------- |
| 1. Unit       | The machine, the limits, the quotes and the saved records | Every pull request                      |
| 2. Simulation | The engine never pays twice, loses sats or lies about it  | Every pull request                      |
| 3. Regtest    | The same with the real app, SDK, Ark server and LNbits    | A change in swaps, a new version of SDK |
| 4. Signet     | A real phone against the public test server of Second     | Before a release that touches swaps     |
| 5. Mainnet    | The signed APK with real sats, [the list](swap-canary.md) | Before a release that touches swaps     |

## 1 and 2: `pnpm test:unit`

`tests/unit/swaps/simulation.test.ts` runs the real engine in a simulated world
(`tests/helpers/swapWorld.ts`) where connections drop, payments settle late and
the app gets closed. It tries 800 random stories for each kind of swap and
counts every sat. When one fails it prints the seed, which repeats exactly the
same story.

It also runs an engine that is wrong on purpose, one that repeats a payment
without asking how the first one ended, and checks that the simulation notices.

`tests/unit/swaps/engine.test.ts` has the cases that are too rare for it.

## 3: regtest

The real app on an emulator, with worthless coins. The network is the one of
[Swaptopia](https://gitlab.com/ark-bitcoin/labs/swaptopia), whose Ark server
has the fees and limits of mainnet, plus an LNbits on one of its Lightning
nodes.

### Start

It needs Docker, Node 22 and an Android emulator. Clone Swaptopia anywhere and
check that `test-env/docker-compose.yml` has the version of the server that the
Bark SDK in `package.json` was made for.

```bash
# The network, funded and with a channel
docker compose -f <swaptopia>/test-env/docker-compose.yml up -d
node tests/regtest/stack.mjs up

# LNbits, on http://127.0.0.1:5001. Create an account there and give it a balance
docker compose -f tests/regtest/lnbits.yml up -d

# The explorer, in another terminal
node tests/regtest/explorer.mjs <swaptopia>

# The app
adb reverse tcp:5001 tcp:5001
EXPO_PUBLIC_NETWORK=regtest pnpm android
```

In the app, change the server to `http://127.0.0.1:5001` before signing in.

### Run

```bash
node tests/regtest/swaps.mjs
```

It makes a real swap for each scenario and then asks the blockchain and LNbits,
not the app, where the sats are. Every sat has to be somewhere:

- A normal swap in both directions
- The app closed right before and right after each call that moves sats: paying
  from LNbits, sending on-chain, boarding the deposit and paying to LNbits.
  "After" is the dangerous one: the sats moved and the app never knew
- The Ark server gone in the middle
- A deposit that is too small, and then the rest

### By hand

These need somebody to look at the screen.

| Do                                                                 | It has to                                        |
| ------------------------------------------------------------------ | ------------------------------------------------ |
| Deposit less than the minimum, then exactly what the app asks for  | Continue                                         |
| Deposit more than the maximum                                      | Swap the maximum and show the rest in Bridge     |
| Replace the deposit with another transaction before it confirms    | Go back to waiting for it                        |
| Cancel, and deposit to the old address                             | Show it in Bridge, and send it back or swap it   |
| Swap more than LNbits has                                          | Say so, nothing leaves                           |
| Swap to Lightning more than the LNbits node can receive            | Ask, and send it to an address instead           |
| Accept a fee and make it go up before the payout                   | Ask again                                        |
| Cut LNbits off (`adb reverse --remove tcp:5001`) before the payout | Say that it waits, and finish when it comes back |
| Sign out while the deposit confirms, and sign in after it          | Finish                                           |
| Leave sats on the phone, clear its data and restore the phrase     | Have the sats back                               |
| Restore another phrase over a wallet that made swaps               | Ask first, and show the old phrase in Settings   |
| Leave sats on the phone, close the app and mine past their expiry  | Still have them: the server renews them          |
| Open a wallet with sats and a swap made by the version before      | Continue                                         |

## 4: signet

Build with `EXPO_PUBLIC_NETWORK=signet`, install it on a real phone and repeat
the list by hand. It uses `https://ark.signet.2nd.dev` and needs an LNbits on
signet.

## 5: mainnet

The list and the results are in [swap-canary.md](swap-canary.md).

## Results

### v1.0.0, 2026-12-24

Bark SDK 0.30.1, server 0.9.3, LNbits 1.7.1, development build on an Android 15
emulator.

| Level         | Result                                                               |
| ------------- | -------------------------------------------------------------------- |
| 1. Unit       | Passes                                                               |
| 2. Simulation | Passes                                                               |
| 3. Regtest    | Passes, except the last row of the table: there is no version before |
| 4. Signet     | Not run                                                              |
| 5. Mainnet    | Not run                                                              |

Regtest found what the other levels could not, all of it fixed:

- The quote to on-chain promised about 100 sats more than what arrived. The
  server uses its own fee rate and counts more bytes for some addresses.
- A late deposit only showed up in Bridge after opening the app again.
- A deposit of another amount was shown with the amount that was asked for.
- After a crash while boarding, the fees left out what the miners took.
- While the server was gone the app kept saying "a few seconds".
- The words of the phrase were on the screen a moment before screenshots were
  blocked.
- The keyboard stayed on top of the sheet that confirms a restore.
- After a payment of more than 5 seconds the balance of LNbits was short of 1%,
  the sats it holds for the fee, because nobody asked it how the payment ended.
