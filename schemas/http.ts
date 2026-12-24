import { z } from 'zod'

/** Error bodies of LNbits (`detail`, `status`) and LNURL servers (`reason`) */
export const ErrorResponseSchema = z.object({
  detail: z
    .union([z.string(), z.array(z.object({ msg: z.string() }))])
    .nullish(),
  reason: z.string().nullish(),
  status: z.string().nullish()
})
