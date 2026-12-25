import { useQuery } from '@tanstack/react-query'

import esplora from '@/api/esplora'

/** Blocks take minutes, and nobody waits for the last second of them */
const INTERVAL = 30_000

/** Confirmations of a bitcoin transaction */
function useConfirmations(txid: string | undefined) {
  return useQuery({
    queryKey: ['confirmations', txid],
    queryFn: () => esplora.getConfirmations(txid!),
    enabled: !!txid,
    refetchInterval: INTERVAL
  })
}

export default useConfirmations
