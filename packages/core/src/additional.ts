import type { DevupApiServers } from './api-struct'
import type { Middleware } from './middleware'

export type Additional<
  T extends string,
  Target extends object,
> = T extends keyof Target ? Target[T] & object : object

export type RequiredOptions<T extends object> = ('params' | 'query' | 'body') &
  keyof T extends never
  ? never
  : T
export type IsCold = keyof DevupApiServers extends never ? true : false
export type DevupApiRequestInit = Omit<RequestInit, 'body'> & {
  body?: object | RequestInit['body']
  params?: Record<string, string | number | boolean | null | undefined>
  query?:
    | ConstructorParameters<typeof URLSearchParams>[0]
    | Record<
        string,
        | string
        | number
        | boolean
        | null
        | undefined
        | (number | string | boolean)[]
      >
  middleware?: Middleware[]
  /**
   * How many more times a GET or HEAD is sent when its connection fails before the answer is read.
   * Other methods are never sent again, as the server may have done what they asked.
   * @default {0}
   */
  retry?: number
}

// biome-ignore lint/suspicious/noExplicitAny: any is used to allow for flexibility in the type
export type ExtractValue<T, V extends string, F = any> = V extends keyof T
  ? T[V]
  : F

export type BoildApiOption<O> = Omit<DevupApiRequestInit, 'params'> &
  Omit<O, 'response' | 'error'>
export type ConditionalApiOption<
  O,
  _Cold extends boolean = IsCold,
> = _Cold extends true ? DevupApiRequestInit : BoildApiOption<O>

export type ApiOption<O extends object, R extends unknown[] = []> = [
  RequiredOptions<O>,
] extends [never]
  ? [options?: ConditionalApiOption<O>, ...R]
  : [options: BoildApiOption<O>, ...R]
