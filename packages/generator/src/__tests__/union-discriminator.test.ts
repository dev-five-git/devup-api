import { describe, expect, test } from 'bun:test'
import type { OpenAPIV3_1 } from 'openapi-types'
import { generateInterface } from '../generate-interface'

/** An internally tagged Rust enum: every member has `shape` with its own value */
const member = (shape: string, rest: Record<string, unknown> = {}) => ({
  type: 'object',
  required: ['shape', ...Object.keys(rest)],
  properties: { shape: { type: 'string', enum: [shape] }, ...rest },
})

const generate = (schemas: Record<string, unknown>) =>
  generateInterface({
    'openapi.json': {
      openapi: '3.1.0',
      info: { title: 'Answers', version: '1.0.0' },
      paths: {
        '/answers': {
          put: {
            operationId: 'saveAnswer',
            requestBody: {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/Answer' },
                },
              },
            },
            responses: {
              '200': {
                description: 'Success',
                content: {
                  'application/json': {
                    schema: { $ref: '#/components/schemas/Answer' },
                  },
                },
              },
            },
          },
        },
      },
      components: { schemas },
    } as unknown as OpenAPIV3_1.Document,
  })

/** What `shape` is in each member, for the request and then the response */
const shapes = (code: string) =>
  [...code.matchAll(/shape\??: (.+);/g)].map(([, type]) => type)

describe('unions told apart by a property', () => {
  test('every member keeps its own value', () => {
    const code = generate({
      Answer: {
        oneOf: [
          member('number', { value: { type: 'number' } }),
          member('yesNo', { yes: { type: 'boolean' } }),
          member('never'),
        ],
      },
    })
    expect(code).toContain('type AnswerShape = "number"')
    const once = ['AnswerShape', '"yesNo"', '"never"']
    expect(shapes(code)).toEqual([...once, ...once])
  })

  test('members with the same values share the alias', () => {
    const code = generate({
      Answer: {
        oneOf: [
          member('number', { value: { type: 'number' } }),
          member('number', { text: { type: 'string' } }),
        ],
      },
    })
    expect(new Set(shapes(code))).toEqual(new Set(['AnswerShape']))
  })

  test('an alias does not take the name of a component with other values', () => {
    const code = generate({
      Answer: member('number'),
      AnswerShape: { type: 'string', enum: ['number', 'yesNo'] },
    })
    expect(new Set(shapes(code))).toEqual(new Set(['"number"']))
    expect(code).not.toContain('type AnswerShape = "number"\n')
  })
})
