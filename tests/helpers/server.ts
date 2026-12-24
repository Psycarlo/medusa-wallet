type SentRequest = {
  url: URL
  method: string
  headers: Record<string, string>
  body: unknown
}

type Answer = { status?: number; body?: unknown }

/**
 * Answers every request with `answer` instead of using the network. Throwing
 * is losing the connection. Returns the requests that were sent.
 */
export function mockServer(
  answer: (request: SentRequest) => Answer | Promise<Answer>
) {
  const requests: SentRequest[] = []

  globalThis.fetch = jest.fn(async (url: string, init: RequestInit = {}) => {
    const request: SentRequest = {
      url: new URL(url),
      method: init.method ?? 'GET',
      headers: init.headers as Record<string, string>,
      body:
        typeof init.body === 'string'
          ? (JSON.parse(init.body) as unknown)
          : undefined
    }
    requests.push(request)

    const { status = 200, body } = await answer(request)
    return new Response(
      typeof body === 'string' ? body : JSON.stringify(body ?? null),
      { status }
    )
  }) as typeof fetch

  return requests
}

export function loseConnection(): never {
  throw new TypeError('Network request failed')
}
