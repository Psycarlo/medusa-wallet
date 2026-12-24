import { type RefObject, useState } from 'react'

import MBottomSheet, { type MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MSegmented from '@/components/MSegmented'
import MWalletPicker from '@/components/MWalletPicker'
import useBitcoinAddress from '@/hooks/query/useBitcoinAddress'
import useWallets from '@/hooks/query/useWallets'
import useAccountId from '@/hooks/useAccountId'
import useT from '@/hooks/useT'
import type { Swap, SwapTarget } from '@/machines/swap'
import { updateSwap } from '@/swaps'
import { findWallet } from '@/utils/wallet'

import SwapAddress from './SwapAddress'

type SwapRedirectProps = {
  ref: RefObject<MSheetRef | null>
  swap: Swap
}

/** Another place for the sats of a swap that can't get to the first one */
export default function SwapRedirect({ ref, swap }: SwapRedirectProps) {
  const t = useT()
  const wallets = useWallets()
  const accountId = useAccountId()
  const [type, setType] = useState<SwapTarget['type']>(
    swap.target.type === 'address' ? 'wallet' : 'address'
  )
  const [walletId, setWalletId] = useState(swap.walletId)
  const [text, setText] = useState('')
  const destination = useBitcoinAddress(text)

  const wallet = findWallet(wallets, walletId)
  const address = destination.data?.address

  function handleConfirm() {
    if (!wallet || !accountId) return
    const target: SwapTarget | null =
      type === 'wallet'
        ? { type: 'wallet' }
        : address
          ? { type: 'address', address }
          : null
    if (!target) return

    ref.current?.dismiss()
    updateSwap(swap.id, {
      type: 'REDIRECTED',
      target,
      accountId,
      walletId: wallet.id
    })
  }

  return (
    <MBottomSheet ref={ref} title={t('swap.redirect')}>
      <MSegmented
        value={type}
        onChange={setType}
        options={[
          { value: 'wallet', label: t('swap.phone.toWallet') },
          { value: 'address', label: t('swap.phone.toAddress') }
        ]}
      />
      {type === 'wallet' ? (
        <MWalletPicker
          label={t('toWallet')}
          wallet={wallet}
          onChange={setWalletId}
        />
      ) : (
        <SwapAddress
          inBottomSheet
          value={text}
          onChange={setText}
          onPaste={setText}
          invalid={destination.data === null}
        />
      )}
      <MButton
        text={t('confirm')}
        disabled={!wallet || (type === 'address' && !address)}
        onPress={handleConfirm}
      />
    </MBottomSheet>
  )
}
