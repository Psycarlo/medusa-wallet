import { z } from 'zod'

const MetadataSchema = z.array(z.tuple([z.string(), z.string()]).rest(z.any()))

/** LUD-06 first answer. Amounts are in millisats */
export const PayRequestSchema = z.object({
  tag: z.literal('payRequest').optional(),
  callback: z.url(),
  minSendable: z.number().positive(),
  maxSendable: z.number().positive(),
  commentAllowed: z.number().nullish(),
  /** JSON text. A malformed one only costs the description */
  metadata: z
    .string()
    .nullish()
    .transform((value): z.infer<typeof MetadataSchema> => {
      try {
        return MetadataSchema.parse(JSON.parse(value ?? '[]'))
      } catch {
        return []
      }
    })
})

/** LUD-06 second answer */
export const PayCallbackSchema = z.object({
  pr: z.string(),
  successAction: z
    .object({
      tag: z.string(),
      message: z.string().nullish(),
      description: z.string().nullish(),
      url: z.string().nullish()
    })
    .nullish()
})
