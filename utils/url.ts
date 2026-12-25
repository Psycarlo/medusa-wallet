const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i

/**
 * `lnbits.example.com/ ` -> `https://lnbits.example.com`. API paths are
 * appended to it, and servers answer `//api/...` with a 404.
 */
function normalizeBaseUrl(url: string) {
  const value = url.trim().replace(/\/+$/, '')
  if (!value) return ''
  return SCHEME.test(value) ? value : `https://${value}`
}

/** `https://lnbits.example.com/path` -> `lnbits.example.com` */
function getHost(url: string) {
  return normalizeBaseUrl(url).replace(SCHEME, '').split(/[/?#]/)[0]
}

export { getHost, normalizeBaseUrl }
