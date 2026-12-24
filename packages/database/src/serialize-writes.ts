import type { PrismaClient } from '../generated/prisma/client.js'

const mutations = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'updateManyAndReturn',
  'upsert',
  'delete',
  'deleteMany',
])

/** The Prisma query behind a queued write, for batch transactions. */
const query = Symbol('query')
type Queued = Promise<unknown> & { [query]: unknown }

/**
 * The SQLite adapter runs every query on one better-sqlite3 connection. A
 * write issued while an interactive transaction is open would run inside
 * it, and its ROLLBACK would undo a write already confirmed to another
 * request. This client queues transactions and the writes made outside
 * them, so that they run one at a time; reads are not queued.
 *
 * The client handed to a transaction callback is Prisma's own and is not
 * queued, so writes inside a transaction go through it. Writing through
 * this client from inside a transaction callback would wait for the
 * transaction to end: a deadlock.
 */
export function serializeWrites(client: PrismaClient): PrismaClient {
  let queue: Promise<unknown> = Promise.resolve()
  function exclusive<T>(run: () => PromiseLike<T>): Promise<T> {
    const result = queue.then(run)
    queue = result.catch(() => undefined)
    return result
  }
  // Like a Prisma query, a write only runs once awaited, so that a batch
  // transaction can still take it.
  function queued(pending: PromiseLike<unknown>): Queued {
    let started: Promise<unknown> | undefined
    const run = () => (started ??= exclusive(() => pending))
    return {
      [query]: pending,
      [Symbol.toStringTag]: 'QueuedWrite',
      then: (fulfilled, rejected) => run().then(fulfilled, rejected),
      catch: (rejected) => run().catch(rejected),
      finally: (settled) => run().finally(settled),
    }
  }
  const delegates = new Map<string, object>()

  return new Proxy(client, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver)
      if (property === '$transaction')
        return (input: unknown, options?: unknown) =>
          exclusive(() =>
            target.$transaction(
              (Array.isArray(input)
                ? input.map((item: Partial<Queued>) => item[query] ?? item)
                : input) as never,
              options as never,
            ),
          )
      if (
        typeof property !== 'string' ||
        property.startsWith('$') ||
        typeof value !== 'object' ||
        value === null
      )
        return value
      // A model delegate: queue its writes, leave its reads alone.
      let delegate = delegates.get(property)
      if (!delegate) {
        delegate = new Proxy(value, {
          get(model, method, modelReceiver) {
            const member: unknown = Reflect.get(model, method, modelReceiver)
            if (typeof method !== 'string' || !mutations.has(method))
              return member
            return (...args: unknown[]) =>
              queued(
                (member as (...input: unknown[]) => PromiseLike<unknown>).apply(
                  model,
                  args,
                ),
              )
          },
        })
        delegates.set(property, delegate)
      }
      return delegate
    },
  })
}
