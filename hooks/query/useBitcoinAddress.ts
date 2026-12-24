import { useQuery } from '@tanstack/react-query'

import { parseDestination } from '@/utils/destination'

/**
 * The Bitcoin address in what the user wrote, pasted or scanned: an address
 * or a payment link with one. `null` when there is none.
 */
function useBitcoinAddress(text: string) {
  const input = text.trim()

  return useQuery({
    queryKey: ['bitcoinAddress', input],
    queryFn: async () => {
      const destination = await parseDestination(input)
      if (destination.type !== 'onchain') return null
      return { address: destination.address, amount: destination.amount ?? 0 }
    },
    enabled: !!input,
    // Read on the phone, without asking anybody
    staleTime: Infinity,
    gcTime: 0
  })
}

export default useBitcoinAddress
