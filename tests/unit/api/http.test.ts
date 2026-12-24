import { z } from 'zod'

import { ApiError, request } from '@/api/http'
import { loseConnection, mockServer } from '@/tests/helpers/server'

const schema = z.object({ value: z.number() })
const URL = 'https://lnbits.example.com/api'

async function getError(call: Promise<unknown>) {
  const error = await call.then(
    () => null,
    (reason: unknown) => reason
  )
  if (!(error instanceof ApiError)) throw new Error('It is not an ApiError')
  return error
}

describe('request', () => {
  it('should send the body and read the answer', async () => {
    const requests = mockServer(() => ({ body: { value: 1, other: 2 } }))

    const answer = await request(URL, {
      schema,
      method: 'POST',
      headers: { 'x-api-key': 'key' },
      body: { amount: 5 }
    })

    expect(answer).toEqual({ value: 1 })
    expect(requests[0]).toMatchObject({
      method: 'POST',
      body: { amount: 5 },
      headers: { 'x-api-key': 'key', 'Content-Type': 'application/json' }
    })
  })

  it('should say that there is no connection', async () => {
    mockServer(loseConnection)
    const error = await getError(request(URL, { schema }))
    expect(error.code).toBe('network')
  })

  it('should give up when the server takes too long', async () => {
    globalThis.fetch = jest.fn(
      (_: string, { signal }: RequestInit) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('Aborted')))
        })
    ) as unknown as typeof fetch

    const error = await getError(request(URL, { schema, timeout: 10 }))
    expect(error.code).toBe('network')
  })

  it.each([401, 403])('should tell a %i from other errors', async (status) => {
    mockServer(() => ({ status, body: { detail: 'Missing user ID.' } }))
    const error = await getError(request(URL, { schema }))
    expect(error).toMatchObject({
      code: 'unauthorized',
      httpStatus: status,
      detail: 'Missing user ID.'
    })
  })

  it('should keep what the server says about a payment', async () => {
    mockServer(() => ({
      status: 520,
      body: { detail: 'Insufficient balance.', status: 'failed' }
    }))
    const error = await getError(request(URL, { schema }))
    expect(error).toMatchObject({
      code: 'server',
      detail: 'Insufficient balance.',
      paymentStatus: 'failed'
    })
  })

  it.each([
    [{ detail: [{ msg: 'Field required' }] }, 'Field required'],
    [{ status: 'ERROR', reason: 'Unknown user' }, 'Unknown user'],
    ['<html>Bad gateway</html>', undefined]
  ])('should read the reason of %j', async (body, detail) => {
    mockServer(() => ({ status: 502, body }))
    const error = await getError(request(URL, { schema }))
    expect(error.detail).toBe(detail)
  })

  it('should refuse answers with another shape', async () => {
    mockServer(() => ({ body: { value: 'one' } }))
    expect((await getError(request(URL, { schema }))).code).toBe('invalid')
  })

  it('should read the errors that LNURL servers send with a 200', async () => {
    mockServer(() => ({ body: { status: 'ERROR', reason: 'Too much' } }))
    const error = await getError(request(URL, { schema }))
    expect(error).toMatchObject({ code: 'invalid', detail: 'Too much' })
  })
})
