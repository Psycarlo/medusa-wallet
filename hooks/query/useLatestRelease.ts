import { useQuery } from '@tanstack/react-query'

import github from '@/api/github'

/** Newest version published on GitHub, without the `v` */
function useLatestRelease() {
  return useQuery({
    queryKey: ['latestRelease'],
    queryFn: () => github.getLatestVersion(),
    // Once per app session: GitHub rate limits unauthenticated requests
    staleTime: Infinity,
    retry: false
  })
}

export default useLatestRelease
