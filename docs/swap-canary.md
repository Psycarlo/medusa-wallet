# Mainnet swap runs

The last gate before a release that touches swaps: real sats, a real phone, the
exact signed APK. Every run is written here, also the ones that fail.

A fix in `swaps/`, `machines/swap.ts`, `store/swaps.ts` or the Bark SDK restarts
the whole list.

## Release candidate

|                  |     |
| ---------------- | --- |
| Version          |     |
| APK SHA-256      |     |
| Phone, Android   |     |
| LNbits server    |     |
| Bark SDK, server |     |

## List

- [ ] 10 swaps in a row to on-chain, from the minimum up to 1,000,000 sats
- [ ] 10 swaps in a row to Lightning, from the minimum up to 1,000,000 sats
- [ ] One swap to on-chain close to the largest amount the app offers
- [ ] One swap to Lightning close to the largest amount the app offers
- [ ] App killed in the middle, to on-chain
- [ ] App killed in the middle, to Lightning
- [ ] Airplane mode in the middle, to on-chain
- [ ] Airplane mode in the middle, to Lightning
- [ ] Phrase restored on a second phone while a deposit is confirming
- [ ] Sats left on the phone, app closed for 4 days, then opened

## Runs

For each swap: `asked = arrived + fees + left on the phone`. Anything that does
not add up is a failure, also a single sat.

| #   | Date | Direction | Asked | Arrived | Lightning fee | Server fee | Miners | Left | Time | Txid or payment hash | Notes |
| --- | ---- | --------- | ----- | ------- | ------------- | ---------- | ------ | ---- | ---- | -------------------- | ----- |
|     |      |           |       |         |               |            |        |      |      |                      |       |
