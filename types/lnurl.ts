export type PayRequest = {
  callback: string
  /** Sats */
  min: number
  /** Sats */
  max: number
  /** Characters, 0 when comments are not accepted */
  maxComment: number
  description?: string
}

/** Shown by the recipient once paid */
export type SuccessAction = {
  message: string
  url?: string
}
