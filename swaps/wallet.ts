import { Directory, File, Paths } from 'expo-file-system'

import { NETWORK } from '@/config/network'
import { getSecret, setSecret } from '@/storage/secure'

import {
  closeBark,
  createPhrase,
  createSwapWallet,
  hasBark,
  isValidPhrase,
  type OpenBark,
  openBark,
  scanBark
} from './bark'
import { SwapWalletError } from './errors'

/**
 * The phrase and the folder of the swap wallet.
 *
 * - Without the phrase, the sats of the folder are lost. It is created once,
 *   and only `restoreSwapWallet` puts another one in its place.
 * - `restoreSwapWallet` is also the only thing that deletes the folder, and
 *   only when there are no sats in it.
 */

const PHRASE_KEY =
  NETWORK === 'mainnet' ? 'swap_phrase' : `swap_phrase_${NETWORK}`
/** Somebody may still pay to an address of a wallet that was replaced */
const OLD_PHRASES_KEY = `${PHRASE_KEY}_old`

let opened: Promise<OpenBark> | null = null

function getFolder() {
  return new Directory(Paths.document, 'swaps', NETWORK)
}

function getPhrase() {
  return getSecret(PHRASE_KEY)
}

function savePhrase(phrase: string) {
  setSecret(PHRASE_KEY, phrase)
  if (getPhrase() !== phrase) throw new SwapWalletError('phraseMissing')
}

function getOldPhrases() {
  return getSecret(OLD_PHRASES_KEY)?.split('\n') ?? []
}

function keepOldPhrase(phrase: string) {
  const others = getOldPhrases().filter((old) => old !== phrase)
  setSecret(OLD_PHRASES_KEY, [phrase, ...others].join('\n'))
}

async function openFolder() {
  const folder = getFolder()
  folder.create({ intermediates: true, idempotent: true })
  // It is there until the first scan ends well
  const scan = new File(folder, 'first-scan')

  if (!hasBark(folder.uri)) {
    scan.create({ overwrite: true })
    if (!getPhrase()) savePhrase(createPhrase())
  }
  const phrase = getPhrase()
  if (!phrase) throw new SwapWalletError('phraseMissing')

  const bark = await openBark(phrase, folder.uri)
  if (!scan.exists) return bark
  try {
    await scanBark(bark)
  } catch (error) {
    // Two of them can't have the same folder open
    await closeBark(bark)
    throw error
  }
  scan.delete()
  return bark
}

/** Everything that asks for the wallet from now on waits for this one */
function setOpened(opening: Promise<OpenBark>) {
  const attempt: Promise<OpenBark> = opening.catch((error: unknown) => {
    // Without a connection the first time: the next call tries again
    if (opened === attempt) opened = null
    throw error
  })
  opened = attempt
  return attempt
}

/** Opens the wallet once, creating it the first time */
function open() {
  return opened ?? setOpened(openFolder())
}

const swapWallet = createSwapWallet(open)

function hasSwapWallet() {
  return getPhrase() !== null
}

async function isEmpty({ wallet, onchain }: OpenBark) {
  await Promise.all([wallet.sync(), onchain.sync()])
  const [offchain, { totalSats }] = await Promise.all([
    wallet.balance(),
    onchain.balance()
  ])
  return Object.values(offchain).every((sats) => sats === 0n) && !totalSats
}

async function replaceWallet(bark: OpenBark, phrase: string) {
  await closeBark(bark)
  const old = getPhrase()
  if (old) keepOldPhrase(old)
  // In this order: a phrase without its folder can be recovered, a folder
  // without its phrase can't
  getFolder().delete()
  savePhrase(phrase)
  return openFolder()
}

/** The phrase was lost, and Bark only opens its wallet with the same one */
async function returnPhrase(phrase: string) {
  const bark = await openBark(phrase, getFolder().uri).catch(() => {
    throw new SwapWalletError('phraseInvalid')
  })
  savePhrase(phrase)
  return bark
}

/**
 * Puts the wallet of `phrase` in the place of the current one, which has to
 * be empty. Its sats show up after some moments, while it is recovered.
 * `checkIsFree` throws when something is using the current one.
 */
async function restoreSwapWallet(phrase: string, checkIsFree: () => void) {
  if (!isValidPhrase(phrase)) throw new SwapWalletError('phraseInvalid')
  const current = getPhrase()

  if (current === null) {
    if (hasBark(getFolder().uri)) setOpened(returnPhrase(phrase))
    else savePhrase(phrase)
  } else if (current !== phrase) {
    const bark = await open()
    if (!(await isEmpty(bark))) throw new SwapWalletError('notEmpty')
    checkIsFree()
    setOpened(replaceWallet(bark, phrase))
  }
  await open()
}

export {
  getOldPhrases,
  getPhrase,
  hasSwapWallet,
  restoreSwapWallet,
  swapWallet
}
