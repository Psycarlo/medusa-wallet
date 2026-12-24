import { useState } from 'react'

import type { SwapSource } from '@/machines/swap'
import { useSwapServerStore } from '@/store/swapServer'
import { findSwapAmount, getSwapQuote, getSwapRange } from '@/swaps/quote'
import { parseDestination } from '@/utils/destination'
import { parseSats } from '@/utils/number'
import { findWallet } from '@/utils/wallet'

import useBitcoinAddress from './query/useBitcoinAddress'
import useSwapBalance from './query/useSwapBalance'
import useSwapServer from './query/useSwapServer'
import useWallets from './query/useWallets'

/** `toOnchain` ends in a Bitcoin address, `toLightning` in a wallet */
type SwapDirection = 'toOnchain' | 'toLightning'

/** All of them are texts, because they come from a link */
type SwapParams = {
  direction?: SwapDirection
  /** `phone` moves the sats that a swap left on the phone */
  source?: 'phone'
  address?: string
  /** With an address, the sats that have to arrive there */
  amount?: string
  walletId?: string
}

type SwapAmount = {
  sats: number
  /** What has to arrive, instead of what leaves */
  isArrival: boolean
}

function getAmount({ address, amount }: SwapParams): SwapAmount {
  return { sats: parseSats(amount), isArrival: !!address }
}

function getSource(params: SwapParams, direction: SwapDirection): SwapSource {
  if (params.source === 'phone') return 'phone'
  return direction === 'toOnchain' ? 'wallet' : 'deposit'
}

/** What the user is filling in, and what it would cost */
function useSwapForm(params: SwapParams) {
  const wallets = useWallets()
  const server = useSwapServer()
  const phone = useSwapBalance()
  const maxReceive = useSwapServerStore((state) => state.maxReceive)

  const [direction, setDirection] = useState<SwapDirection>(
    params.direction === 'toLightning' ? 'toLightning' : 'toOnchain'
  )
  const [walletId, setWalletId] = useState(params.walletId)
  const [text, setText] = useState(params.address ?? '')
  const [amount, setAmount] = useState(() => getAmount(params))

  // The camera comes back to this screen with the address that it read
  const [readAddress, setReadAddress] = useState(params.address)
  if (params.address !== readAddress) {
    setReadAddress(params.address)
    setText(params.address ?? '')
    if (params.amount) setAmount(getAmount(params))
  }

  const wallet = findWallet(wallets, walletId)
  const destination = useBitcoinAddress(text)
  const source = getSource(params, direction)
  const target = direction === 'toOnchain' ? 'address' : 'wallet'
  const held = phone.data?.held ?? 0

  function quoteFor(sats: number) {
    if (!server.data || sats <= 0) return null
    const { fees } = server.data
    return getSwapQuote({ source, target, sats, held, fees })
  }

  function getSats() {
    if (source === 'phone') return held
    if (!amount.isArrival || !server.data || amount.sats === 0)
      return amount.sats
    return findSwapAmount(amount.sats, (sats) => quoteFor(sats)?.arrives ?? 0)
  }

  const sats = getSats()
  const range =
    server.data &&
    getSwapRange({
      source,
      target,
      held,
      fees: server.data.fees,
      limits: server.data,
      maxReceive,
      balance: wallet?.balance ?? 0
    })

  /** Links can say how much has to arrive */
  async function paste(input: string) {
    setText(input)
    const pasted = await parseDestination(input)
    if (pasted.type === 'onchain' && pasted.amount)
      setAmount({ sats: pasted.amount, isArrival: true })
  }

  return {
    source,
    direction,
    setDirection,
    wallet,
    setWalletId,
    /** What was written, and the address that was found in it */
    text,
    setText,
    paste,
    address: destination.data?.address,
    isAddressWrong: destination.data === null,
    sats,
    setSats: (value: number) => setAmount({ sats: value, isArrival: false }),
    held,
    /** Nothing to send: the bitcoin arrived outside of a swap */
    isDeposited: source === 'deposit' && (phone.data?.deposited ?? 0) >= sats,
    server,
    quote: quoteFor(sats),
    range
  }
}

export type { SwapDirection, SwapParams }
export default useSwapForm
