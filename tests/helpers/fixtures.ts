import type { Transaction } from '@/types/transaction'
import type { Wallet } from '@/types/wallet'

/** Examples of BOLT11 and others that are public. Nobody can be paid with them */
export const INVOICE = {
  bolt11:
    'lnbc2500u1pvjluezsp5zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zyg3zygspp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdq5xysxxatsyp3k7enxv4jsxqzpu9qrsgquk0rl77nj30yxdy8j9vdx85fkpmdla2087ne0xh8nhedh8w27kyke0lp53ut353s06fv3qfegext0eh0ymjpf39tuven09sam30g4vgpfna3rh',
  paymentHash:
    '0001020304050607080900010203040506070809000102030405060708090102',
  sats: 250_000,
  description: '1 cup coffee',
  /** Made in 2017, for one minute */
  expiresAt: 1_496_314_718_000
}

export const AMOUNTLESS_INVOICE =
  'lnbc1pvjluezpp5qqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqqqsyqcyq5rqwzqfqypqdpl2pkx2ctnv5sxxmmwwd5kgetjypeh2ursdae8g6twvus8g6rfwvs8qun0dfjkxaq8rkx3yf5tcsyz3d73gafnh3cax9rn449d9p5uxz9ezhhypd0elx87sjle52x86fux2ypatgddc6k63n7erqz25le42c4u4ecky03ylcqca784w'

export const SIGNET_INVOICE =
  'lntbs10u1p5et0y3sp5cp3sp45t3hh84t08gcf49ye8athryy36vjym5q0r65sjxen5qkeqpp57m9wees47jhe83cjvtyaln0lpfne90scfvyhk630eklrpnuvfgqqdq4g9exkgznw3hhyefqyvensxqzjccqp2rzjq2v454h7kjlfx9c6kcfeprd4d7lsn4cmhsngyuvmx9pr6lmepgu0cpzs3yqqqtqqqqqqqqqpqqqqqzsqqc9qxpqysgqsxudq7yy8nq4lmct42eq6rhq4rl76w2u89w35nas4djcdyw4dvz9qs40ta8s9nu8sypwzr6hpsdelgaurn8nw0mr69nnmke7nmma25sqnxeyj0'

export const ADDRESS = {
  segwit: 'bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq',
  taproot: 'bc1p00000000xxxhdqfw0zgkc0h00u9702naqf3k98kw554epmmkannqlvr5n0',
  signet: 'tb1qur637t05mfk6483kpxtvqufxdz54mg0et6hs8n'
}

export function createWallet(wallet: Partial<Wallet> = {}): Wallet {
  return {
    id: 'wallet',
    name: 'Savings',
    adminkey: 'adminkey',
    inkey: 'inkey',
    balance: 1000,
    createdAt: 0,
    ...wallet
  }
}

export function createTransaction(
  transaction: Partial<Transaction> = {}
): Transaction {
  return {
    id: 'hash',
    type: 'in',
    state: 'success',
    sats: 1000,
    fee: 0,
    timestamp: 0,
    walletId: 'wallet',
    bolt11: 'lnbc1',
    ...transaction
  }
}
