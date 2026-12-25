# @devup-api/react-query

Type-safe React Query hooks built on top of `@devup-api/fetch` and `@tanstack/react-query`.

## Installation

```bash
npm install @devup-api/react-query @tanstack/react-query
```

## Prerequisites

Make sure you have `@tanstack/react-query` set up in your React application:

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Your app */}
    </QueryClientProvider>
  )
}
```

## Usage

### Create the Hooks

Create an API client with `@devup-api/fetch`, and the hooks from it:

```tsx
// api.ts
import { createApi } from '@devup-api/fetch'
import { createQueryClient } from '@devup-api/react-query'

export const api = createApi({
  baseUrl: 'https://api.example.com',
  headers: { 'X-Client': 'web' },
})

export const queryClient = createQueryClient(api)
```

This is not the `QueryClient` of TanStack Query. Both are needed: that one holds the cache, and this one has the hooks for your API.

### useQuery

```tsx
import { queryClient } from './api'

function UsersList() {
  // Using operationId
  const { data, isLoading, error } = queryClient.useQuery('get', 'getUsers', {
    query: { page: 1, limit: 20 },
  })

  // Using path
  const { data: user } = queryClient.useQuery('get', '/users/{id}', {
    params: { id: '123' },
  })

  if (isLoading) return <div>Loading...</div>
  if (error) return <div>Error: {error.message}</div>
  return <div>{/* Render your data */}</div>
}
```

React Query options come after the options of the request:

```tsx
const { data } = queryClient.useQuery(
  'get',
  'getUsers',
  { query: { page: 1 } },
  {
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
    retry: 3,
  },
)
```

### useMutation

```tsx
import { useQueryClient } from '@tanstack/react-query'
import { queryClient } from './api'

function CreateUser() {
  const cache = useQueryClient()
  const createUser = queryClient.useMutation('post', 'createUser', {
    onSuccess: () =>
      // Every page of the list
      cache.invalidateQueries({
        queryKey: queryClient.getQueryKey('get', 'getUsers'),
      }),
  })

  return (
    <button
      disabled={createUser.isPending}
      onClick={() =>
        createUser.mutate({
          body: { name: 'John Doe', email: 'john@example.com' },
        })
      }
    >
      {createUser.isPending ? 'Creating...' : 'Create User'}
    </button>
  )
}
```

`put`, `patch` and `delete` work the same way. Path parameters go to `mutate` as well:

```tsx
const deleteUser = queryClient.useMutation('delete', '/users/{id}')

deleteUser.mutate({ params: { id: '123' } })
```

### Query Keys

A key is made of the method, the path and the options, such as `['get', '/users', { query: { page: 1 } }]`. An operationId is turned into its path, so do not write keys by hand. `getQueryKey` returns the key of a request, and without options it matches that request with any options.

## Response Handling

`data` is what the API answered, and `error` is what it answered with an error status. Both are typed based on your OpenAPI schema. Unlike with `@devup-api/fetch`, there is no `{ data, error, response }` around them:

```tsx
const { data, error } = queryClient.useQuery('get', 'getUser', {
  params: { id: '123' },
})

data?.name
error?.message
```

## API Methods

- `createQueryClient(api)` - creates the hooks below for an API client
- `queryClient.useQuery(method, path, options, queryOptions, tanstackClient)`
- `queryClient.useSuspenseQuery(method, path, options, queryOptions, tanstackClient)`
- `queryClient.useInfiniteQuery(method, path, options, queryOptions, tanstackClient)` - `options` also takes `getNextPageParam` and `initialPageParam`. The page is sent as `page` in the query
- `queryClient.useQueries([[method, path, options, queryOptions], ...], { combine })`
- `queryClient.useMutation(method, path, mutationOptions, tanstackClient)`
- `queryClient.getQueryKey(method, path, options)`

## Type Safety

All API hooks are fully typed based on your OpenAPI schema:

- Path parameters are type-checked
- Request bodies are type-checked
- Query parameters are type-checked
- Response types are inferred automatically
- Error types are inferred automatically

## License

Apache 2.0

