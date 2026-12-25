/** biome-ignore-all lint/suspicious/noExplicitAny: any is used to allow for flexibility in the type */
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createApi } from '@devup-api/fetch'
import { QueryClient } from '@tanstack/react-query'
import * as indexModule from '../index'

const packageRoot = join(import.meta.dir, '..', '..')

test.each([
  ['the package', join(packageRoot, 'README.md')],
  ['the repository', join(packageRoot, '..', '..', 'README.md')],
])('README of %s only shows what there is', (_, path) => {
  const readme = readFileSync(path, 'utf8')

  const imported = [
    ...readme.matchAll(/import \{([^}]*)\} from '@devup-api\/react-query'/g),
  ].flatMap(([, names]) => names?.split(',').map((name) => name.trim()))
  expect(imported.length).toBeGreaterThan(0)
  for (const name of imported) expect(indexModule).toHaveProperty(name ?? '')

  const called = [...readme.matchAll(/\bqueryClient\.(\w+)\(/g)]
  expect(called.length).toBeGreaterThan(0)
  for (const [, name] of called) {
    expect(indexModule.DevupQueryClient.prototype).toHaveProperty(name ?? '')
  }

  // A key has the method and the path, and not the operationId
  expect(readme).not.toMatch(/queryKey: \['/)
})

test('a key without options is of every request to its path', async () => {
  const queryClient = indexModule.createQueryClient(
    createApi('https://api.example.com'),
  )
  const key = (...args: unknown[]) =>
    (queryClient.getQueryKey as any)(...args) as unknown[]
  const cache = new QueryClient()
  const first = key('get', '/users', { query: { page: 1 } })
  const other = key('get', '/posts', { query: { page: 1 } })
  cache.setQueryData(first, [])
  cache.setQueryData(other, [])

  await cache.invalidateQueries({ queryKey: key('get', '/users') })
  expect(cache.getQueryState(first)?.isInvalidated).toBe(true)
  expect(cache.getQueryState(other)?.isInvalidated).toBe(false)
})
