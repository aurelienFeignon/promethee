import { AsyncLocalStorage } from 'node:async_hooks'
import type { PrismaClient } from '../generated/prisma/client.js'

/** Raw queries of the client, queued like the model queries. */
const rawQueries = new Set([
  '$queryRaw',
  '$queryRawUnsafe',
  '$executeRaw',
  '$executeRawUnsafe',
])

/** The Prisma query behind a queued one, for batch transactions. */
const query = Symbol('query')
type Queued = Promise<unknown> & { [query]: unknown }

/**
 * The SQLite adapter runs every query on one better-sqlite3 connection, so
 * a query issued while an interactive transaction is open runs inside it:
 * a read would see its uncommitted state, and its ROLLBACK would undo a
 * write already confirmed to another request. This client queues every
 * query, reads included, and every transaction, so that they run one at a
 * time.
 *
 * The client handed to a transaction callback is Prisma's own and is not
 * queued: queries inside a transaction go through it. A call to this
 * client from inside a transaction callback would wait for the transaction
 * to end; it fails at once instead. A query that waits longer than
 * `timeout` milliseconds for its turn fails too, and never runs.
 */
export function serializeWrites(
  client: PrismaClient,
  { timeout = 10_000 }: { timeout?: number } = {},
): PrismaClient {
  const inTransaction = new AsyncLocalStorage<true>()
  let queue: Promise<void> = Promise.resolve()

  function exclusive<T>(run: () => PromiseLike<T>): Promise<T> {
    if (inTransaction.getStore())
      return Promise.reject(
        new Error(
          'Database queried outside the open transaction: use the transaction client',
        ),
      )
    const previous = queue
    let release = () => {}
    queue = previous.then(() => new Promise<void>((done) => (release = done)))
    return new Promise<T>((resolve, reject) => {
      let expired = false
      const timer = setTimeout(() => {
        expired = true
        reject(new Error(`Database queue wait over ${timeout} ms`))
      }, timeout)
      void previous.then(() => {
        clearTimeout(timer)
        if (expired) return release()
        Promise.resolve()
          .then(run)
          .then(resolve, reject)
          .finally(() => release())
      })
    })
  }
  // Like a Prisma query, a queued one only runs once awaited, so that a
  // batch transaction can still take it.
  function queued(pending: PromiseLike<unknown>): Queued {
    let started: Promise<unknown> | undefined
    const run = () => (started ??= exclusive(() => pending))
    return {
      [query]: pending,
      [Symbol.toStringTag]: 'QueuedQuery',
      then: (fulfilled, rejected) => run().then(fulfilled, rejected),
      catch: (rejected) => run().catch(rejected),
      finally: (settled) => run().finally(settled),
    }
  }
  const queuedCall =
    (target: object, method: unknown) =>
    (...args: unknown[]) =>
      queued(
        (method as (...input: unknown[]) => PromiseLike<unknown>).apply(
          target,
          args,
        ),
      )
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
                : (transaction: unknown) =>
                    inTransaction.run(true, () =>
                      (input as (transaction: unknown) => unknown)(transaction),
                    )) as never,
              options as never,
            ),
          )
      if (typeof property !== 'string') return value
      if (rawQueries.has(property)) return queuedCall(target, value)
      if (property.startsWith('$') || typeof value !== 'object' || !value)
        return value
      // A model delegate: queue its queries, leave its other members.
      let delegate = delegates.get(property)
      if (!delegate) {
        delegate = new Proxy(value, {
          get(model, method, modelReceiver) {
            const member: unknown = Reflect.get(model, method, modelReceiver)
            return typeof member === 'function'
              ? queuedCall(model, member)
              : member
          },
        })
        delegates.set(property, delegate)
      }
      return delegate
    },
  })
}
