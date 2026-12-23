import { expect, test } from 'bun:test'
import type { OpenAPIV3_1 } from 'openapi-types'
import { generateZodSchemas } from '../generate-zod'

const items = { $ref: '#/components/schemas/Card' }

/** `Card` is reachable only through the `cards` property of `Portfolio`. */
const createSchemas = (
  cards: unknown,
): Record<string, OpenAPIV3_1.Document> => ({
  'openapi.json': {
    openapi: '3.1.0',
    info: { title: 'Test API', version: '1.0.0' },
    paths: {
      '/portfolio': {
        get: {
          responses: {
            '200': {
              description: 'Success',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Portfolio' },
                },
              },
            },
          },
        },
      },
    },
    components: {
      schemas: {
        Portfolio: { type: 'object', properties: { cards } },
        Card: {
          type: 'object',
          properties: { label: { $ref: '#/components/schemas/Label' } },
        },
        Label: { type: 'object', properties: { text: { type: 'string' } } },
      },
    },
  } as unknown as OpenAPIV3_1.Document,
})

const names = (code: string, pattern: RegExp) => [
  ...new Set(Array.from(code.matchAll(pattern), (match) => match[1])),
]

test.each([
  ['array', { type: 'array', items }],
  ['3.0 nullable array', { type: 'array', nullable: true, items }],
  ['3.1 nullable array', { type: ['array', 'null'], items }],
  ['3.1 nullable array, null first', { type: ['null', 'array'], items }],
  ['union with null', { anyOf: [{ type: 'array', items }, { type: 'null' }] }],
])('%s: every schema used by z.lazy is defined', (_, cards) => {
  const code = generateZodSchemas(createSchemas(cards))

  const used = names(code, /z\.lazy\(\(\) => (\w+)\)/g)
  const defined = names(code, /^const (\w+) =/gm)
  expect(used.sort()).toEqual(['_Card', '_Label'])
  expect(defined).toEqual(expect.arrayContaining(used))
})
