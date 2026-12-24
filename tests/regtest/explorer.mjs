/**
 * The block explorer of the regtest network: the one of Swaptopia, which adds
 * to electrs what Bark needs and electrs does not have.
 *
 *   node tests/regtest/explorer.mjs <folder of Swaptopia>
 */
import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const ELECTRS_PORT = 3002
const PORT = 3003

const [folder] = process.argv.slice(2)
if (!folder) {
  console.error('Usage: node tests/regtest/explorer.mjs <folder of Swaptopia>')
  process.exit(1)
}

const file = path.resolve(folder, 'test-env/esplora-shim.mjs')
// Started by itself it stops at once on Windows, so only its parts are used
const { readBody, REGTEST_FEE_ESTIMATES, submitPackage } = await import(
  pathToFileURL(file).href
)

function send(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(body)
}

function forward(request, response) {
  const { method, headers, url } = request
  const upstream = http.request(
    { host: '127.0.0.1', port: ELECTRS_PORT, path: url, method, headers },
    (answer) => {
      response.writeHead(answer.statusCode ?? 502, answer.headers)
      answer.pipe(response)
    }
  )
  upstream.on('error', () => send(response, 502, '{}'))
  request.pipe(upstream)
}

const server = http.createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(
    request.url ?? '/',
    'http://localhost'
  )
  if (pathname === '/fee-estimates') {
    send(response, 200, JSON.stringify(REGTEST_FEE_ESTIMATES))
    return
  }
  if (request.method !== 'POST' || pathname !== '/txs/package') {
    forward(request, response)
    return
  }
  try {
    const transactions = JSON.parse(await readBody(request))
    const { status, body } = await submitPackage(transactions, searchParams)
    send(response, status, body)
  } catch (error) {
    send(response, 500, JSON.stringify({ error: String(error) }))
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Explorer ready on port ${PORT}`)
})
