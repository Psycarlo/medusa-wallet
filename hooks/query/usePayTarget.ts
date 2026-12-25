import { useQuery } from '@tanstack/react-query'

import lnurl from '@/api/lnurl'
import type { PayTarget } from '@/types/payTarget'
import { type Destination, parseDestination } from '@/utils/destination'
import { getHost } from '@/utils/url'

type Resolved =
  | { target: PayTarget }
  /** Has to be paid in another way, or can't be paid */
  | { target: null; destination: Destination }

/** Reads a destination and asks its server, if it has one, what it accepts */
function usePayTarget(input: string) {
  return useQuery({
    queryKey: ['payTarget', input],
    queryFn: async (): Promise<Resolved> => {
      const destination = await parseDestination(input)

      if (destination.type === 'invoice' && destination.invoice.amountMsat) {
        const { invoice } = destination
        const sats = Math.ceil(destination.invoice.amountMsat / 1000)
        return { target: { type: 'invoice', invoice, sats } }
      }

      if (destination.type === 'lnurl') {
        const { url, address } = destination
        const request = await lnurl.getPayRequest(url)
        return {
          target: { type: 'lnurl', request, host: getHost(url), address }
        }
      }

      return { target: null, destination }
    },
    // Another payment to the same place asks again
    staleTime: Infinity,
    gcTime: 0
  })
}

export default usePayTarget
