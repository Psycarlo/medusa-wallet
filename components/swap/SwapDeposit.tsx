import { StyleSheet } from 'react-native'

import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MCopyRow from '@/components/MCopyRow'
import MNotice from '@/components/MNotice'
import MQRCode from '@/components/MQRCode'
import MText from '@/components/MText'
import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'
import useAmounts from '@/hooks/useAmounts'
import useCopy from '@/hooks/useCopy'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import { getDepositSats, isDepositEnough, type Swap } from '@/machines/swap'
import { useSettingsStore } from '@/store/settings'

const BTC_DECIMALS = 8

type SwapDepositProps = {
  address: string
  swap: Swap
}

/** Where to send the bitcoin, and what is known about it so far */
export default function SwapDeposit({ address, swap }: SwapDepositProps) {
  const t = useT()
  const { copy, copied } = useCopy()
  const amounts = useAmounts()
  const bitcoinUnit = useSettingsStore((state) => state.bitcoinUnit)

  const arrived = getDepositSats(swap)
  const missing = swap.deposit?.missing ?? 0
  const asked = missing > 0 ? missing : swap.sats

  if (isDepositEnough(swap))
    return (
      <MNotice
        icon="check"
        title={t('swap.deposit.seen', { amount: amounts.withUnit(arrived) })}
        text={t('swap.deposit.seenDescription')}
      />
    )

  // What other wallets understand, so it is what gets copied
  const btc = (asked / SATOSHIS_IN_BITCOIN).toFixed(BTC_DECIMALS)

  return (
    <MStack gap="lg">
      {missing > 0 && (
        <MNotice
          icon="triangleAlert"
          tone="danger"
          title={t('swap.deposit.missing', {
            amount: amounts.withUnit(missing)
          })}
          text={t('swap.deposit.missingDescription', {
            amount: amounts.withUnit(arrived)
          })}
        />
      )}
      <MStack center gap="sm">
        <MQRCode
          value={`bitcoin:${address}?amount=${btc}`}
          label={t('swap.deposit.code')}
        />
        <MText color="muted" center style={styles.hint}>
          {t('swap.deposit.hint')}
        </MText>
      </MStack>
      <MCard list>
        <MCopyRow label={t('swap.deposit.address')} value={address} full />
        <MCopyRow
          label={t('swap.deposit.amount')}
          value={btc}
          display={
            bitcoinUnit === 'btc'
              ? `${btc} BTC`
              : `${btc} BTC · ${amounts.withUnit(asked)}`
          }
        />
      </MCard>
      <MButton
        text={t('swap.deposit.copyAddress')}
        icon="copy"
        doneText={t('copied')}
        done={copied}
        variant="secondary"
        onPress={() => copy(address)}
      />
    </MStack>
  )
}

const styles = StyleSheet.create({
  hint: {
    maxWidth: 300
  }
})
