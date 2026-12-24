export type Wallet = {
  id: string
  name: string
  adminkey: string
  inkey: string
  /** Sats, can hold a fraction because fees are paid in millisats */
  balance: number
  /** Unix milliseconds */
  createdAt: number
  /** Color saved on the server. LNbits has its own names, unknown to Medusa */
  color?: string
}

export type User = {
  id: string
  username: string
  email: string
  /** Oldest first: the first one is the default wallet */
  wallets: Wallet[]
}
