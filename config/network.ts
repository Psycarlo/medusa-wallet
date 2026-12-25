const NETWORKS = ['mainnet', 'signet', 'regtest'] as const
export type Network = (typeof NETWORKS)[number]

/**
 * Bitcoin network of the app. Always mainnet, except in builds made to test
 * swaps with worthless coins (see `docs/swap-tests.md`).
 */
export const NETWORK: Network =
  NETWORKS.find((network) => network === process.env.EXPO_PUBLIC_NETWORK) ??
  'mainnet'

const BOLT11_NETWORKS: Record<Network, string> = {
  mainnet: 'bc',
  signet: 'tbs',
  regtest: 'bcrt'
}

/** Network part of a BOLT11 prefix, e.g. `ln` + `bc` */
export const BOLT11_NETWORK = BOLT11_NETWORKS[NETWORK]
