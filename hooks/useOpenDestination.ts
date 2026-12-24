import { useRouter } from 'expo-router'

import type { TranslationKey } from '@/locales'
import {
  type Destination,
  getDestinationProblem,
  parseBitcoinAddress,
  parseDestination
} from '@/utils/destination'

type Options = {
  walletId?: string
  /** For addresses: the sats of the phone go there */
  source?: 'phone'
  /** Takes the place of the current screen instead of opening on top of it */
  replace?: boolean
}

/** Opens the screen that can pay what the user pasted, scanned or typed */
function useOpenDestination({
  walletId,
  source,
  replace = false
}: Options = {}) {
  const router = useRouter()

  function open(destination: Destination, input: string) {
    const wallet = walletId ? { walletId } : {}

    if (destination.type === 'onchain') {
      // Goes back to the swap when the camera was opened from it
      const navigate = replace ? router.dismissTo : router.navigate
      navigate({
        pathname: '/swap/new',
        params: {
          direction: 'toOnchain',
          address: destination.address,
          ...(destination.amount && { amount: destination.amount }),
          ...(source && { source }),
          ...wallet
        }
      })
      return
    }

    const navigate = replace ? router.replace : router.navigate
    navigate({
      pathname: '/pay',
      params: { destination: input.trim(), ...wallet }
    })
  }

  /** Resolves with the problem when nothing can pay it */
  async function openInput(input: string): Promise<TranslationKey | null> {
    // The sats of the phone can't pay the invoice of a link with both
    const address = source && (await parseBitcoinAddress(input))
    const destination = address || (await parseDestination(input))
    const problem = getDestinationProblem(destination)
    if (!problem) open(destination, input)
    return problem
  }

  return { open, openInput }
}

export default useOpenDestination
