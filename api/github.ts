import { z } from 'zod'

import { request } from './http'

const RELEASES_URL =
  'https://api.github.com/repos/Psycarlo/medusa-wallet/releases/latest'

async function getLatestVersion() {
  const { tag_name: tagName } = await request(RELEASES_URL, {
    schema: z.object({ tag_name: z.string() }),
    headers: { Accept: 'application/vnd.github+json' }
  })
  return tagName.replace(/^v/, '')
}

export default { getLatestVersion }
