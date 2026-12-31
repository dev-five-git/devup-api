/** biome-ignore-all lint/suspicious/noExplicitAny: any is used to allow for flexibility in the type */
import { afterEach, beforeEach, expect, mock, test } from 'bun:test'
import { DevupApi } from '../api'
import { createApi } from '../create-api'

const originalFetch = globalThis.fetch

beforeEach(() => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch
})

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('request defaults to GET when no method is specified', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.request('/test' as never)

  expect(fetcher).toHaveBeenCalledTimes(1)
  const request = fetcher.mock.calls[0]?.[0] as Request
  expect(request.method).toBe('GET')
  expect(request.url).toBe('https://api.example.com/test')
})

test.each([
  ['https://api.example.com', 'https://api.example.com'],
  ['https://api.example.com/', 'https://api.example.com'],
  ['http://localhost:3000', 'http://localhost:3000'],
  ['http://localhost:3000/', 'http://localhost:3000'],
] as const)(
  'constructor removes trailing slash: %s -> %s',
  (baseUrl, expected) => {
    const api = new DevupApi(baseUrl, undefined, 'openapi.json')
    expect(api.getBaseUrl()).toBe(expected)
  },
)

test.each([
  [undefined, {}],
  [{}, {}],
  [
    { headers: { Authorization: 'Bearer token' } },
    { headers: { Authorization: 'Bearer token' } },
  ],
] as const)(
  'constructor accepts defaultOptions: %s -> %s',
  (defaultOptions, expected) => {
    const api = new DevupApi(
      'https://api.example.com',
      defaultOptions,
      'openapi.json',
    )
    expect(api.getDefaultOptions()).toEqual(expected)
  },
)

test.each([
  [{}, {}],
  [
    { headers: { 'Content-Type': 'application/json' } },
    { headers: { 'Content-Type': 'application/json' } },
  ],
] as const)(
  'setDefaultOptions updates defaultOptions: %s -> %s',
  (options, expected) => {
    const api = new DevupApi(
      'https://api.example.com',
      undefined,
      'openapi.json',
    )
    api.setDefaultOptions(options)
    expect(api.getDefaultOptions()).toEqual(expected)
  },
)

test.each([
  ['GET', 'get'],
  ['GET', 'GET'],
  ['POST', 'post'],
  ['POST', 'POST'],
  ['PUT', 'put'],
  ['PUT', 'PUT'],
  ['DELETE', 'delete'],
  ['DELETE', 'DELETE'],
  ['PATCH', 'patch'],
  ['PATCH', 'PATCH'],
] as const)(
  'HTTP method %s calls request with correct method',
  async (expectedMethod, methodName) => {
    const api = new DevupApi(
      'https://api.example.com',
      undefined,
      'openapi.json',
    )
    const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

    await (api as any)[methodName]('/test' as never)

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const call = mockFetch.mock.calls[0]
    expect(call).toBeDefined()
    if (call) {
      const request = call[0] as Request
      expect(request.method).toBe(expectedMethod)
    }
  },
)

test('request serializes plain object body to JSON', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.post(
    '/test' as never,
    {
      body: { name: 'test', value: 123 },
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    const body = await request.text()
    expect(body).toBe(JSON.stringify({ name: 'test', value: 123 }))
  }
})

test('request does not serialize non-plain object body', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>
  const formData = new FormData()
  formData.append('file', 'test')

  await api.post(
    '/test' as never,
    {
      body: formData,
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    // FormData should not be serialized with JSON.stringify and should be passed as-is
    // Request body should not be null
    expect(request.body).not.toBeNull()
    // FormData is automatically set to multipart/form-data
    // body should exist
    expect(request.body).toBeDefined()
  }
})

test('request serializes plain object body to JSON with custom headers', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.post(
    '/test' as never,
    {
      body: { name: 'test', value: 123 },
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    const body = await request.text()
    expect(body).toBe(JSON.stringify({ name: 'test', value: 123 }))
    expect(request.headers.get('Content-Type')).toBe('application/json')
  }
})

test('request merges defaultOptions with request options', async () => {
  const api = new DevupApi(
    'https://api.example.com',
    {
      headers: { 'X-Default': 'default-value' },
    },
    'openapi.json',
  )
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get(
    '/test' as never,
    {
      headers: { 'X-Request': 'request-value' },
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    expect(request.headers.get('X-Default')).toBe('default-value')
    expect(request.headers.get('X-Request')).toBe('request-value')
  }
})

test.each([
  ['object', { 'X-Token': 'default' }],
  ['Headers', new Headers({ 'X-Token': 'default' })],
  ['entries', [['X-Token', 'default']] as [string, string][]],
])(
  'default headers given as %s are sent and per-call headers win',
  async (_, headers) => {
    const api = createApi({ baseUrl: 'https://api.example.com', headers })
    const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

    await api.get('/test' as never)
    await api.get(
      '/test' as never,
      { headers: { 'x-token': 'per-call' } } as never,
    )
    await api.get('/test' as never)

    expect(
      mockFetch.mock.calls.map(([request]) =>
        (request as Request).headers.get('X-Token'),
      ),
    ).toEqual(['default', 'per-call', 'default'])
  },
)

test('default Content-Type applies to JSON bodies', async () => {
  const api = createApi({
    baseUrl: 'https://api.example.com',
    headers: { 'Content-Type': 'application/vnd.api+json' },
  })
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.post('/test' as never, { body: { a: 1 } } as never)

  const [request] = mockFetch.mock.calls[0] as [Request]
  expect(request.headers.get('Content-Type')).toBe('application/vnd.api+json')
})

test.each([
  ['FormData', () => new FormData(), 'multipart/form-data'],
  [
    'URLSearchParams',
    () => new URLSearchParams('a=1'),
    'application/x-www-form-urlencoded',
  ],
  ['Blob', () => new Blob(['x'], { type: 'image/png' }), 'image/png'],
])(
  'default Content-Type does not override the type of a %s body',
  async (_, createBody, expected) => {
    const api = createApi({
      baseUrl: 'https://api.example.com',
      headers: { 'Content-Type': 'application/json' },
    })
    const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

    await api.post('/test' as never, { body: createBody() } as never)

    const [request] = mockFetch.mock.calls[0] as [Request]
    expect(request.headers.get('Content-Type')).toStartWith(expected)
  },
)

test.each([
  [
    { page: 1, query: undefined, status: null },
    'https://api.example.com/test?page=1',
  ],
  [{ query: undefined }, 'https://api.example.com/test'],
])('request omits nullish query values: %p -> %s', async (query, expected) => {
  const api = createApi('https://api.example.com')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get('/test' as never, { query } as never)

  const [request] = mockFetch.mock.calls[0] as [Request]
  expect(request.url).toBe(expected)
})

test('request uses params to replace path parameters', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get(
    '/users/{id}' as never,
    {
      params: { id: '123' },
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    expect(request.url).toBe('https://api.example.com/users/123')
  }
})

test.each([
  ['../members', 'https://api.example.com/admin/notices/..%2Fmembers'],
  ['a/b', 'https://api.example.com/admin/notices/a%2Fb'],
  ['x?y=1', 'https://api.example.com/admin/notices/x%3Fy%3D1'],
  ['x#y', 'https://api.example.com/admin/notices/x%23y'],
] as const)(
  'request sends path param %s as one encoded segment',
  async (id, expected) => {
    const api = createApi('https://api.example.com')
    const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

    await api.delete(
      '/admin/notices/{id}' as never,
      { params: { id } } as never,
    )

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const [request] = mockFetch.mock.calls[0] as [Request]
    expect(request.url).toBe(expected)
  },
)

test.each(['.', '..'] as const)(
  'request rejects path param %s without fetching',
  async (id) => {
    const api = createApi('https://api.example.com')
    const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

    await expect(
      api.delete('/admin/notices/{id}' as never, { params: { id } } as never),
    ).rejects.toThrow(
      `Path parameter "id" cannot be "${id}": it would change the request path`,
    )
    expect(mockFetch).not.toHaveBeenCalled()
  },
)

test('request returns response with data on success', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ id: 1, name: 'test' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  expect('data' in result).toBe(true)
  if ('data' in result && result.data !== undefined) {
    expect(result.data).toEqual({ id: 1, name: 'test' })
  }
  expect(result.error).toBeUndefined()
  expect(result.response).toBeDefined()
  expect(result.response.ok).toBe(true)
})

test('request returns response with error on failure', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  expect('error' in result).toBe(true)
  if ('error' in result && result.error !== undefined) {
    expect(result.error).toEqual({ message: 'Not found' })
  }
  expect(result.data).toBeUndefined()
  expect(result.response).toBeDefined()
  expect(result.response.ok).toBe(false)
})

test('request handles 204 No Content response', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(null, {
        status: 204,
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = await api.delete('/test' as never)

  if ('data' in result) {
    expect(result.data).toBeUndefined()
  }
  if ('error' in result) {
    expect(result.error).toBeUndefined()
  }
  expect(result.response).toBeDefined()
  expect(result.response.status).toBe(204)
})

test('use method adds middleware', () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const middleware1 = {
    onRequest: async () => undefined,
  }
  const middleware2 = {
    onResponse: async () => undefined,
  }

  api.use(middleware1, middleware2)

  // Middleware is added, verify by using it in a request
  expect(api).toBeDefined()
})

test('onRequest middleware can modify request', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  api.use({
    onRequest: async ({ request }) => {
      const modifiedUrl = request.url.replace('/test', '/modified')
      return new Request(modifiedUrl, request)
    },
  })

  await api.get('/test' as never)

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    expect(request.url).toContain('/modified')
  }
})

test('onRequest middleware can return Response to skip fetch', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>
  const mockResponse = new Response(JSON.stringify({ cached: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

  api.use({
    onRequest: async () => mockResponse,
  })

  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  expect(mockFetch).toHaveBeenCalledTimes(0)
  expect(result.response).toBe(mockResponse)
  if ('data' in result && result.data !== undefined) {
    expect(result.data).toEqual({ cached: true })
  }
})

test('onRequest middleware throws error when returning invalid value', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')

  api.use({
    onRequest: async () => 'invalid' as unknown as Request,
  })

  await expect(api.get('/test' as never)).rejects.toThrow(
    'onRequest: must return new Request() or Response() when modifying the request',
  )
})

test('onResponse middleware can modify response', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ id: 1 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  let middlewareCalled = false

  api.use({
    onResponse: async ({ response }) => {
      middlewareCalled = true
      return new Response(JSON.stringify({ id: 1, modified: true }), {
        status: response.status,
        headers: response.headers,
      })
    },
  })

  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  expect(middlewareCalled).toBe(true)
  expect(result.response).toBeDefined()
  const responseData = await result.response.json()
  expect(responseData).toEqual({ id: 1, modified: true })
})

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })

test('onResponse middleware can send the request again, as the README shows', async () => {
  const bodies: string[] = []
  const answers = [json({ code: 'expired' }, 401), json({ id: 1 })]
  globalThis.fetch = mock(async (request: Request) => {
    bodies.push(await request.text())
    return answers.shift()
  }) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  api.use({
    onResponse: async ({ request, response }) =>
      response.status === 401 ? fetch(request) : undefined,
  })

  const result = (await api.post(
    '/test' as never,
    { body: { name: 'a' } } as never,
  )) as any

  expect(bodies).toEqual(['{"name":"a"}', '{"name":"a"}'])
  expect(result).toMatchObject({ data: { id: 1 }, isOk: true, isError: false })
  expect(result.error).toBeUndefined()
  expect(result.response.status).toBe(200)
})

test('onResponse middleware can turn an answer into an error', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  api.use({ onResponse: async () => json({ code: 'broken' }, 500) })

  const result = (await api.get('/test' as never)) as any

  expect(result).toMatchObject({
    error: { code: 'broken' },
    isOk: false,
    isError: true,
  })
  expect(result.data).toBeUndefined()
})

test('onError middleware can answer with something else', async () => {
  globalThis.fetch = mock(async () =>
    json({ code: 'down' }, 503),
  ) as unknown as typeof fetch
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  api.use({ onError: async () => json({ fallback: true }) })

  const result = (await api.get('/test' as never)) as any

  expect(result).toMatchObject({ data: { fallback: true }, isOk: true })
  expect(result.error).toBeUndefined()
})

test.each([
  ['the same response', (response: Response) => response],
  [
    'one that was read already',
    (response: Response) => {
      const read = new Response('{}', { status: response.status })
      read.text()
      return read
    },
  ],
])('onResponse middleware can return %s', async (_, answer) => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  api.use({ onResponse: async ({ response }) => answer(response) })

  const result = (await api.get('/test' as never)) as any

  expect(result).toMatchObject({ data: { success: true }, isOk: true })
})

test('onResponse middleware can return Error', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ id: 1 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const customError = new Error('Custom error')

  api.use({
    onResponse: async () => customError,
  })

  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  expect(result.error).toBe(customError)
})

test('onError middleware is called when onResponse is not defined and error exists', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  let errorMiddlewareCalled = false

  // onError is called when there's an error and no onResponse handler returned a result
  api.use({
    onError: async ({ error }) => {
      errorMiddlewareCalled = true
      expect(error).toBeDefined()
      return undefined
    },
  })

  await api.get('/test' as never)

  // onError should be called when there's an error response (404)
  expect(errorMiddlewareCalled).toBe(true)
})

test('onError middleware can return Error', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const customError = new Error('Custom error from middleware')

  // onError returns a custom Error to replace the original error
  api.use({
    onError: async () => customError,
  })

  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  // onError is called and returns the custom error
  expect(result.error).toBe(customError)
})

test('onError middleware can return Response', async () => {
  globalThis.fetch = mock(() =>
    Promise.resolve(
      new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  ) as unknown as typeof fetch

  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const recoveryResponse = new Response(JSON.stringify({ recovered: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })

  // onError returns a recovery Response to replace the error
  api.use({
    onError: async () => recoveryResponse,
  })

  const result = (await api.get('/test' as never)) as {
    data?: unknown
    error?: unknown
    response: Response
  }

  // onError is called and returns the recovery response
  expect(result.response).toBe(recoveryResponse)
})

test('middleware can be passed in request options', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>
  let requestMiddlewareCalled = false

  await api.get(
    '/test' as never,
    {
      middleware: [
        {
          onRequest: async () => {
            requestMiddlewareCalled = true
            return undefined
          },
        },
      ],
    } as never,
  )

  expect(requestMiddlewareCalled).toBe(true)
  expect(mockFetch).toHaveBeenCalledTimes(1)
})

test('next options reach fetch for the framework cache', async () => {
  const next = { revalidate: 60, tags: ['posts'] }
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get('/test' as never, { next } as never)

  expect(fetcher.mock.calls[0]?.[1]).toEqual({ next })
})

test('next options survive a middleware that replaces the request', async () => {
  const next = { revalidate: 60 }
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>
  api.use({
    onRequest: async ({ request }) =>
      new Request(request, { headers: { Authorization: 'Bearer token' } }),
  })

  await api.get('/test' as never, { next } as never)

  const [request, init] = fetcher.mock.calls[0] ?? []
  expect((request as Request).headers.get('Authorization')).toBe('Bearer token')
  expect(init).toEqual({ next })
})

test('next options of a request replace the default ones', async () => {
  const api = new DevupApi(
    'https://api.example.com',
    { next: { revalidate: 60 } } as never,
    'openapi.json',
  )
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get('/test' as never)
  await api.get('/test' as never, { next: { revalidate: 0 } } as never)

  expect(fetcher.mock.calls.map((call) => call[1])).toEqual([
    { next: { revalidate: 60 } },
    { next: { revalidate: 0 } },
  ])
})

test('any option a Request drops reaches fetch', async () => {
  const api = new DevupApi(
    'https://api.example.com',
    { tls: { rejectUnauthorized: false } } as never,
    'openapi.json',
  )
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get('/test' as never, { proxy: 'http://localhost:8080' } as never)

  expect(fetcher.mock.calls[0]?.[1]).toEqual({
    tls: { rejectUnauthorized: false },
    proxy: 'http://localhost:8080',
  })
})

test('options a middleware can change are not given to fetch again', async () => {
  const next = { revalidate: 60 }
  const api = new DevupApi(
    'https://api.example.com',
    { headers: { 'X-Default': '1' } },
    'openapi.json',
  )
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>
  const timeout = AbortSignal.abort()

  await api.post(
    '/test/{id}' as never,
    {
      body: { name: 'a' },
      cache: 'no-store',
      credentials: 'include',
      headers: { 'X-Request': '1' },
      middleware: [
        {
          onRequest: async ({ request }: { request: Request }) => {
            const headers = new Headers(request.headers)
            headers.set('Authorization', 'Bearer token')
            return new Request(request, { headers, signal: timeout })
          },
        },
      ],
      next,
      params: { id: 1 },
      query: { page: 1 },
      signal: new AbortController().signal,
    } as never,
  )

  const [request, init] = fetcher.mock.calls[0] ?? []
  expect(init).toEqual({ next })
  expect((request as Request).headers.get('Authorization')).toBe('Bearer token')
  expect((request as Request).headers.get('X-Default')).toBe('1')
  expect((request as Request).signal.aborted).toBe(true)
  expect(await (request as Request).json()).toEqual({ name: 'a' })
})

test('fetch receives only the request without extra options', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const fetcher = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.get('/test' as never)

  expect(fetcher.mock.calls[0]).toHaveLength(1)
})

test('request uses method from options when provided', async () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const mockFetch = globalThis.fetch as unknown as ReturnType<typeof mock>

  await api.request(
    '/test' as never,
    {
      method: 'POST',
    } as never,
  )

  expect(mockFetch).toHaveBeenCalledTimes(1)
  const call = mockFetch.mock.calls[0]
  expect(call).toBeDefined()
  if (call) {
    const request = call[0] as Request
    expect(request.method).toBe('POST')
  }
})

test('resolveEndpoint returns key as url when no URL map entry exists', () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = api.resolveEndpoint('GET' as any, '/users' as any)
  expect(result.url).toBe('/users')
  expect(result.method).toBe('GET')
})

test('resolveEndpoint returns key as url for unknown operationId', () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = api.resolveEndpoint('POST' as any, 'unknownOp' as any)
  expect(result.url).toBe('unknownOp')
  expect(result.method).toBe('POST')
})

test('resolveEndpoint normalizes lowercase method to uppercase', () => {
  const api = new DevupApi('https://api.example.com', undefined, 'openapi.json')
  const result = api.resolveEndpoint('get' as any, '/users' as any)
  expect(result.method).toBe('GET')
  expect(result.url).toBe('/users')
})

test.each([
  ['GET', '/users'],
  ['POST', '/users'],
  ['PUT', '/users/{id}'],
  ['DELETE', '/users/{id}'],
  ['PATCH', '/users/{id}'],
] as const)(
  'resolveEndpoint preserves method %s for path %s',
  (method, path) => {
    const api = new DevupApi(
      'https://api.example.com',
      undefined,
      'openapi.json',
    )
    const result = api.resolveEndpoint(method as any, path as any)
    expect(result.method).toBe(method)
    expect(result.url).toBe(path)
  },
)

/** The answers to give in turn: an Error is a connection that fails. */
function answerInTurn(...answers: (Error | Response)[]) {
  const fetcher = mock(async (_request: Request, _init?: RequestInit) => {
    const answer = answers.shift()
    if (answer instanceof Error) throw answer
    return answer
  })
  globalThis.fetch = fetcher as unknown as typeof fetch
  return fetcher
}

const dropped = () => new TypeError('fetch failed')

test.each(['GET', 'HEAD'])(
  'retry sends a %s again when its connection fails',
  async (method) => {
    const fetcher = answerInTurn(dropped(), json({ id: 1 }))
    const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

    const result = await api.request('/test' as never, { method } as never)

    expect(result.isOk).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[1]?.[0].url).toBe('https://api.example.com/test')
  },
)

test('retry sends a request again when the connection fails while reading', async () => {
  const cut = new Response(
    new ReadableStream({
      start: (controller) => controller.error(new TypeError('terminated')),
    }),
  )
  const fetcher = answerInTurn(cut, json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  const result = await api.get('/test' as never)

  expect(result.data as unknown).toEqual({ id: 1 })
  expect(fetcher).toHaveBeenCalledTimes(2)
})

test('retry gives the last failure when every attempt fails', async () => {
  const last = dropped()
  const fetcher = answerInTurn(dropped(), dropped(), last, json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 2 })

  await expect(api.get('/test' as never)).rejects.toBe(last)
  expect(fetcher).toHaveBeenCalledTimes(3)
})

test('a request is sent once unless retry is given', async () => {
  const fetcher = answerInTurn(dropped(), json({ id: 1 }))
  const api = createApi('https://api.example.com')

  await expect(api.get('/test' as never)).rejects.toThrow('fetch failed')
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test('retry of a request replaces the default one', async () => {
  const fetcher = answerInTurn(dropped(), json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  await expect(
    api.get('/test' as never, { retry: 0 } as never),
  ).rejects.toThrow('fetch failed')
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
  'retry never sends a %s again, as the server may have done it',
  async (method) => {
    const fetcher = answerInTurn(dropped(), json({ id: 1 }))
    const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

    await expect(
      api.request('/test' as never, { method } as never),
    ).rejects.toThrow('fetch failed')
    expect(fetcher).toHaveBeenCalledTimes(1)
  },
)

test('retry leaves an answer of the server as it is', async () => {
  const fetcher = answerInTurn(json({ code: 'down' }, 503), json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  const result = await api.get('/test' as never)

  expect(result.response.status).toBe(503)
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test('retry does not ask again for an answer that is not JSON', async () => {
  const fetcher = answerInTurn(new Response('<html>'), json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  await expect(api.get('/test' as never)).rejects.toBeInstanceOf(SyntaxError)
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test('retry stops when the request is aborted', async () => {
  const controller = new AbortController()
  const fetcher = mock(async () => {
    controller.abort()
    throw dropped()
  })
  globalThis.fetch = fetcher as unknown as typeof fetch
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  await expect(
    api.get('/test' as never, { signal: controller.signal } as never),
  ).rejects.toThrow('fetch failed')
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test('retry is not given to fetch, and the other options are given every time', async () => {
  const next = { revalidate: 60 }
  const fetcher = answerInTurn(dropped(), json({ id: 1 }))
  const api = createApi({ baseUrl: 'https://api.example.com', retry: 1 })

  await api.get('/test' as never, { next } as never)

  expect(fetcher.mock.calls.map((call) => call[1])).toEqual([
    { next },
    { next },
  ])
})
