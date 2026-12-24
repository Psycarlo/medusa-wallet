import { WALLET_COLORS, type WalletColor } from '@/config/colors'
import type { User, Wallet } from '@/types/wallet'

import { getHost } from './url'

const ROUTING_FEE_RATE = 0.01
const MIN_ROUTING_FEE = 2

/** The oldest wallet, which owns the Lightning address */
function isDefaultWallet(walletId: Wallet['id'], wallets: Wallet[]) {
  return wallets[0]?.id === walletId
}

/** The wallet with `walletId`, or the default one */
function findWallet(wallets: Wallet[], walletId?: Wallet['id']) {
  return wallets.find(({ id }) => id === walletId) ?? wallets[0]
}

function getTotalBalance(wallets: Wallet[]) {
  return wallets.reduce((total, { balance }) => total + balance, 0)
}

/** The same person can have accounts in several servers */
function getAccountId(user: User, lnbitsUrl: string) {
  return `${getHost(lnbitsUrl)}/${user.id}`
}

function findColor(id: string | undefined) {
  return WALLET_COLORS.find((color) => color.id === id)
}

/** From the server when Medusa wrote it, then from the phone */
function getWalletColor(
  wallet: Wallet,
  /** Of any version of the app, so it can have colors that are gone */
  walletColors: Record<Wallet['id'], string>
): WalletColor {
  return (
    findColor(wallet.color) ??
    findColor(walletColors[wallet.id]) ??
    WALLET_COLORS[0]
  )
}

/**
 * Sats LNbits holds back for the fees of a payment by default. The server can
 * have other limits: the review of a payment asks it for the real ones.
 */
function estimateFeeReserve(sats: number) {
  return Math.max(MIN_ROUTING_FEE, Math.ceil(sats * ROUTING_FEE_RATE))
}

/** Most sats that can be sent keeping enough for the fees */
function getMaxSendable(balance: number) {
  let max = Math.floor(balance / (1 + ROUTING_FEE_RATE))
  while (max > 0 && max + estimateFeeReserve(max) > balance) max--
  return Math.max(max, 0)
}

export {
  estimateFeeReserve,
  findWallet,
  getAccountId,
  getMaxSendable,
  getTotalBalance,
  getWalletColor,
  isDefaultWallet
}
