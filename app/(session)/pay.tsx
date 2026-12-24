import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useEffectEvent } from 'react'
import { View } from 'react-native'

import MEmptyState from '@/components/MEmptyState'
import MSpinner from '@/components/MSpinner'
import MText from '@/components/MText'
import PayFlow from '@/components/pay/PayFlow'
import usePayTarget from '@/hooks/query/usePayTarget'
import useOpenDestination from '@/hooks/useOpenDestination'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { TranslationKey } from '@/locales'
import { space } from '@/styles'
import {
  type Destination,
  getDestinationProblem,
  isLightningAddress
} from '@/utils/destination'
import { getAddressErrorKey, getErrorKey } from '@/utils/errors'

function getProblem(destination: Destination): TranslationKey | null {
  // LNbits refuses the ones without an amount
  return destination.type === 'invoice'
    ? 'destinations.noAmount'
    : getDestinationProblem(destination)
}

/**
 * Pays an invoice, a Lightning address or an LNURL. Opened from Send, from the
 * camera and from links of other apps, which can hold anything.
 */
export default function Pay() {
  const t = useT()
  const router = useRouter()
  const { destination = '', walletId } = useLocalSearchParams<{
    destination: string
    walletId?: string
  }>()
  const { open } = useOpenDestination({ walletId, replace: true })

  const { data, error, refetch, isFetching } = usePayTarget(destination)
  const target = data?.target

  const other = data?.target === null ? data.destination : null
  const problem = other && getProblem(other)

  // On-chain addresses belong to the swap screen
  const isElsewhere = !!other && !problem
  const openElsewhere = useEffectEvent(() => {
    if (other) open(other, destination)
  })
  useEffect(() => {
    if (isElsewhere) openElsewhere()
  }, [isElsewhere])

  if (target)
    return (
      <PayFlow key={destination} target={target} initialWalletId={walletId} />
    )

  // Most of the time an address that does not work is a typing mistake
  const address = isLightningAddress(destination) ? destination : null
  const addressProblem = address && error ? getAddressErrorKey(error) : null

  function getDescription() {
    if (problem) return t(problem)
    if (!address || !addressProblem) return t(getErrorKey(error))
    return t(addressProblem, { address, host: address.split('@')[1] })
  }

  function getAction() {
    if (problem) return undefined
    if (addressProblem)
      return {
        text: t('edit'),
        onPress: () =>
          router.dismissTo({
            pathname: '/send',
            params: { input: destination, ...(walletId && { walletId }) }
          })
      }
    return {
      text: t('tryAgain'),
      loading: isFetching,
      onPress: () => refetch()
    }
  }

  return (
    <MScreen title={t('send')} leave="close">
      {problem || error ? (
        <MEmptyState
          icon="triangleAlert"
          title={t('cantPay')}
          description={getDescription()}
          action={getAction()}
        />
      ) : (
        <View style={{ paddingTop: space['2xl'] }}>
          <MStack center gap="md">
            <MSpinner size="large" />
            <MText color="muted">{t('askingRecipient')}</MText>
          </MStack>
        </View>
      )}
    </MScreen>
  )
}
