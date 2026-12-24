import type { Bolt11 } from '@/utils/bolt11'

import type { PayRequest } from './lnurl'

/** Somebody that can be paid, with everything that is known about it */
export type PayTarget =
  | { type: 'invoice'; invoice: Bolt11; sats: number }
  | { type: 'lnurl'; request: PayRequest; host: string; address?: string }
