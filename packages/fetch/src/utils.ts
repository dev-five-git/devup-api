import type { DevupApiRequestInit } from '@devup-api/core'

export function isPlainObject(obj: unknown): obj is object {
  if (obj === null || typeof obj !== 'object') return false

  const proto = Object.getPrototypeOf(obj)
  return proto === Object.prototype
}

export function getApiEndpoint(
  baseUrl: string,
  path: string,
  params?: object,
): string {
  let ret = `${baseUrl}${path}`
  for (const [key, value] of Object.entries(params ?? {})) {
    const placeholder = `{${key}}`
    if (!ret.includes(placeholder)) continue
    const encoded = encodeURIComponent(String(value))
    // encodeURIComponent keeps "." and "..", and URL parsers resolve them as dot segments.
    if (encoded === '.' || encoded === '..') {
      throw new Error(
        `Path parameter "${key}" cannot be "${encoded}": it would change the request path`,
      )
    }
    ret = ret.replaceAll(placeholder, () => encoded)
  }
  return ret
}

export function objectToURLSearchParams(
  obj: Record<string, unknown>,
): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) continue
    if (typeof value === 'object') {
      params.append(key, JSON.stringify(value))
    } else {
      params.append(key, String(value))
    }
  }
  return params
}

export function objectToFormData(obj: Record<string, unknown>): FormData {
  const formData = new FormData()
  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) continue
    if (value instanceof File || value instanceof Blob) {
      formData.append(key, value)
    } else if (typeof value === 'object') {
      formData.append(key, JSON.stringify(value))
    } else {
      formData.append(key, String(value))
    }
  }
  return formData
}

export function getQueryString(
  query: NonNullable<DevupApiRequestInit['query']>,
): URLSearchParams {
  if (typeof query === 'string') {
    return new URLSearchParams(query)
  }
  if (isPlainObject(query)) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined) continue
      if (Array.isArray(value)) {
        for (const v of value) {
          if (v === null || v === undefined) continue
          params.append(key, String(v))
        }
      } else {
        params.append(key, String(value))
      }
    }
    return params
  }
  return new URLSearchParams(query)
}

// What a Request already carries, plus the options devup-api reads itself.
const REQUEST_OPTIONS = new Set([
  'body',
  'cache',
  'credentials',
  'duplex',
  'headers',
  'integrity',
  'keepalive',
  'method',
  'middleware',
  'mode',
  'params',
  'priority',
  'query',
  'redirect',
  'referrer',
  'referrerPolicy',
  'retry',
  'signal',
  'window',
])

/**
 * Options that `new Request()` drops, such as `next` (Next.js) or `proxy` and `tls` (Bun).
 * They have to go to fetch directly. The rest stays out, because an option given to
 * fetch wins over the Request and would undo what a middleware changed.
 */
export function getExtraFetchOptions(
  options: object,
): Record<string, unknown> | undefined {
  const extra = Object.entries(options).filter(
    ([key, value]) => value !== undefined && !REQUEST_OPTIONS.has(key),
  )
  return extra.length > 0 ? Object.fromEntries(extra) : undefined
}

/**
 * Sends a GET or HEAD up to `retry` more times when its connection fails, for example because
 * the server closed a kept-alive connection just as the request went out. Node.js gives that
 * failure to the caller, where a browser sends the request again by itself.
 */
export async function sendAgainOnFailure<T>(
  send: () => Promise<T>,
  { method, signal }: Request,
  retry = 0,
): Promise<T> {
  let left = method === 'GET' || method === 'HEAD' ? retry : 0
  for (;;) {
    try {
      return await send()
    } catch (error) {
      // An answer that is not JSON came over a connection that works
      if (left <= 0 || signal.aborted || error instanceof SyntaxError) {
        throw error
      }
      left -= 1
    }
  }
}
