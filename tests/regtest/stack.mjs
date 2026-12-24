/**
 * Controls the regtest network that docs/swap-tests.md starts.
 *
 *   node tests/regtest/stack.mjs up                     funds and opens channels
 *   node tests/regtest/stack.mjs mine [blocks]
 *   node tests/regtest/stack.mjs fund <address> <sats>
 *   node tests/regtest/stack.mjs address                a new one of the miner
 *   node tests/regtest/stack.mjs received <address>     in sats
 */
import { execFileSync } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const STACK = 'swaptopia-regtest'
const SATS = 100_000_000
/** Enough for the rewards of the first blocks to be spent */
const FIRST_BLOCKS = 150
const CHANNEL_SATS = 16_000_000

function docker(...args) {
  return execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  }).trim()
}

function inContainer(name, ...command) {
  return docker('exec', `${STACK}-${name}-1`, ...command)
}

function bitcoin(...args) {
  const login = ['-regtest', '-rpcuser=second', '-rpcpassword=ark']
  return inContainer('bitcoind', 'bitcoin-cli', ...login, ...args)
}

function miner(...args) {
  return bitcoin('-rpcwallet=miner', ...args)
}

/** `cln` belongs to the Ark server and `cln-user` to LNbits */
function lightning(node, ...args) {
  const answer = inContainer(node, 'lightning-cli', '--regtest', ...args)
  // It also prints warnings
  return JSON.parse(answer.replaceAll(/^#.*\n/gm, ''))
}

function createAddress() {
  return miner('getnewaddress', '', 'bech32m')
}

function mine(blocks = 1) {
  miner('generatetoaddress', String(blocks), createAddress())
}

function fund(address, sats) {
  return miner('sendtoaddress', address, (sats / SATS).toFixed(8))
}

/** Also what is not confirmed yet */
function getReceived(address) {
  return Math.round(Number(miner('getreceivedbyaddress', address, '0')) * SATS)
}

/** Stops the Ark server without closing its connections, like a bad network */
function pauseServer() {
  docker('pause', `${STACK}-captaind-1`)
}

function resumeServer() {
  docker('unpause', `${STACK}-captaind-1`)
}

async function waitFor(name, check) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      if (check()) return
    } catch {
      // Still starting
    }
    await wait(1500)
  }
  throw new Error(`${name} did not start`)
}

function openMinerWallet() {
  if (JSON.parse(bitcoin('listwallets')).includes('miner')) return
  try {
    bitcoin('loadwallet', 'miner')
  } catch {
    bitcoin('createwallet', 'miner')
  }
}

async function setUp() {
  openMinerWallet()
  if (Number(bitcoin('getblockcount')) < FIRST_BLOCKS) mine(FIRST_BLOCKS)

  await waitFor('The Lightning nodes', () =>
    ['cln', 'cln-user'].every((node) => lightning(node, 'getinfo').id)
  )
  for (const node of ['cln', 'cln-user'])
    fund(lightning(node, 'newaddr').bech32, 5 * SATS)
  mine(6)
  await waitFor('The funds of LNbits', () =>
    lightning('cln-user', 'listfunds').outputs.some(
      ({ status }) => status === 'confirmed'
    )
  )

  const { id } = lightning('cln', 'getinfo')
  lightning('cln-user', 'connect', id, 'cln', '9735')
  if (lightning('cln-user', 'listpeerchannels').channels.length === 0)
    lightning(
      'cln-user',
      '-k',
      'fundchannel',
      `id=${id}`,
      `amount=${CHANNEL_SATS}`,
      // Half for each side, so both can pay
      `push_msat=${(CHANNEL_SATS / 2) * 1000}`
    )
  mine(6)
  await waitFor('The channel', () =>
    lightning('cln-user', 'listpeerchannels').channels.some(
      ({ state }) => state === 'CHANNELD_NORMAL'
    )
  )

  const config = ['--config', '/root/captaind/captaind.toml']
  const wallet = inContainer('captaind', 'captaind', ...config, 'rpc', 'wallet')
  fund(JSON.parse(wallet).rounds.address, 10 * SATS)
  mine(6)
}

const COMMANDS = {
  up: setUp,
  mine: (blocks) => mine(blocks),
  fund: (address, sats) => fund(address, Number(sats)),
  address: createAddress,
  received: getReceived
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, ...args] = process.argv.slice(2)
  if (!(name in COMMANDS)) {
    console.error(`Commands: ${Object.keys(COMMANDS).join(', ')}`)
    process.exit(1)
  }
  console.log((await COMMANDS[name](...args)) ?? 'Done')
}

export { createAddress, fund, getReceived, mine, pauseServer, resumeServer }
