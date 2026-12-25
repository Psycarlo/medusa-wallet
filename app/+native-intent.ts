import { useLinkStore } from '@/store/link'

const PAYMENT_LINK = /^(?:lightning|lnurlp):/i

type SystemPath = {
  path: string
  /** The link opened the app */
  initial: boolean
}

/** Payment links are not routes: they wait for the session (see `store/link`) */
export function redirectSystemPath({ path, initial }: SystemPath) {
  if (!PAYMENT_LINK.test(path)) return path

  useLinkStore.getState().open(path)
  return initial ? '/' : null
}
