import { type z } from 'zod'

import { ErrorResponseSchema } from '@/schemas/http'

const DEFAULT_TIMEOUT = 20_000

type ApiErrorCode =
  /** No answer: offline, DNS, timeout. The request may have been processed */
  | 'network'
  /** 401 or 403 */
  | 'unauthorized'
  /** The server answered with an error */
  | 'server'
  /** The server answered something that is not what was asked for */
  | 'invalid'

type ApiErrorOptions = {
  /** Reason given by the server, in English */
  detail?: string
  httpStatus?: number
  /** State of the payment behind the error, only sent by LNbits */
  paymentStatus?: string
}

class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly detail?: string
  readonly httpStatus?: number
  readonly paymentStatus?: string

  constructor(code: ApiErrorCode, options: ApiErrorOptions = {}) {
    super(options.detail ?? `Request failed: ${code}`)
    this.name = 'ApiError'
    this.code = code
    this.detail = options.detail
    this.httpStatus = options.httpStatus
    this.paymentStatus = options.paymentStatus
  }
}

type RequestOptions<T> = {
  schema: z.ZodType<T>
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
  /** Milliseconds */
  timeout?: number
}

function parseErrorBody(json: unknown) {
  const { data } = ErrorResponseSchema.safeParse(json)
  if (!data) return {}

  const detail =
    typeof data.detail === 'string' ? data.detail : data.detail?.[0]?.msg

  return {
    detail: detail ?? data.reason ?? undefined,
    paymentStatus: data.status ?? undefined
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/**
 * Fetches `url` and validates the answer with `schema`. Always throws an
 * `ApiError`, so callers only have to look at its `code`.
 */
async function request<T>(
  url: string,
  {
    schema,
    method = 'GET',
    headers,
    body,
    timeout = DEFAULT_TIMEOUT
  }: RequestOptions<T>
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  let response: Response
  let json: unknown
  try {
    response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      // LNbits also answers a login with a cookie, which is kept in plain text
      credentials: 'omit',
      signal: controller.signal
    })
    json = await readJson(response)
  } catch {
    throw new ApiError('network')
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    const isUnauthorized = response.status === 401 || response.status === 403
    throw new ApiError(isUnauthorized ? 'unauthorized' : 'server', {
      ...parseErrorBody(json),
      httpStatus: response.status
    })
  }

  const { data, success } = schema.safeParse(json)
  if (!success)
    throw new ApiError('invalid', {
      ...parseErrorBody(json),
      httpStatus: response.status
    })

  return data
}

export { ApiError, request }
