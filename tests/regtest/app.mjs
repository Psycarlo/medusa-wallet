/** Drives the development build that runs on an Android emulator */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'

const APP = 'bz.medusa.wallet'
/** The one of `pnpm android` */
const METRO = 'http://127.0.0.1:8082'
const CALL_TIMEOUT = 8000
/** How long the app stops at a point, so it can be closed there */
const FREEZE = 90_000
const FROZEN = 'REGTEST_FROZEN'

const { ANDROID_HOME } = process.env
const ADB = ANDROID_HOME
  ? path.join(ANDROID_HOME, 'platform-tools', 'adb')
  : 'adb'

function adb(...args) {
  return execFileSync(ADB, args, { encoding: 'utf8' })
}

async function connect() {
  const pages = await (await fetch(`${METRO}/json/list`)).json()
  const page = pages.findLast(
    ({ webSocketDebuggerUrl }) => webSocketDebuggerUrl
  )
  if (!page) throw new Error('The app is not connected to Metro')

  const url = page.webSocketDebuggerUrl.replace('localhost', '127.0.0.1')
  const socket = new WebSocket(url, { headers: { Origin: METRO } })
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve)
    socket.addEventListener('error', () => reject(new Error('No debugger')))
  })
  return socket
}

/** Never an answer while the app is frozen or closed */
async function evaluate(socket, id, expression) {
  const answer = new Promise((resolve) => {
    socket.addEventListener('message', function listen({ data }) {
      const message = JSON.parse(data)
      if (message.id !== id) return
      socket.removeEventListener('message', listen)
      resolve(message.result)
    })
  })
  const params = { expression, returnByValue: true }
  socket.send(JSON.stringify({ id, method: 'Runtime.evaluate', params }))
  const timeout = new AbortController()
  const result = await Promise.race([
    answer,
    wait(CALL_TIMEOUT, null, { signal: timeout.signal })
  ])
  timeout.abort()
  if (!result) throw new Error('The app did not answer')
  if (result.exceptionDetails)
    throw new Error(JSON.stringify(result.exceptionDetails))
  return result.result.value
}

/**
 * Runs the body of an async function inside the app and gives what it returns.
 * `load('swaps/index.ts')` is the module of that file.
 */
async function runInApp(body) {
  const socket = await connect()
  try {
    await evaluate(
      socket,
      1,
      `globalThis.regtest = undefined;
      (async () => {
        const load = (file) => {
          for (const [id, module] of __r.getModules())
            if (module?.verboseName?.replaceAll('\\\\', '/').endsWith(file))
              return __r(id)
          throw new Error(file + ' is not loaded')
        }
        ${body}
      })().then(
        (value) => { globalThis.regtest = JSON.stringify({ value }) },
        (error) => { globalThis.regtest = JSON.stringify({ error: String(error?.message ?? error) }) }
      );
      'started'`
    )
    for (let id = 2; id < 100; id++) {
      const answer = await evaluate(socket, id, 'globalThis.regtest')
      if (answer) {
        const { value, error } = JSON.parse(answer)
        if (error) throw new Error(error)
        return value
      }
      await wait(500)
    }
    throw new Error('The app did not finish')
  } finally {
    socket.close()
  }
}

/** Code for the app: stops everything right where it is called */
const FREEZE_CODE = `() => {
  console.log('${FROZEN}')
  const end = Date.now() + ${FREEZE}
  while (Date.now() < end);
}`

function clearLog() {
  adb('logcat', '-c')
}

function isFrozen() {
  return adb('logcat', '-d', '-s', 'ReactNativeJS').includes(FROZEN)
}

/** Like the system does it: without telling the app */
function killApp() {
  adb('shell', 'am', 'force-stop', APP)
}

function openApp() {
  const url = `exp+medusa-wallet://expo-development-client/?url=${encodeURIComponent(METRO)}`
  adb(
    'shell',
    'am',
    'start',
    '-a',
    'android.intent.action.VIEW',
    '-d',
    `'${url}'`
  )
}

export { clearLog, FREEZE_CODE, isFrozen, killApp, openApp, runInApp }
