import type { ServerResponse } from 'node:http'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { errorSchema } from '@promethee/contracts'
import type {
  PrivilegeCode,
  Profile,
  RealtimeEvent,
} from '@promethee/contracts'
import { can } from '../access/access.js'
import type { Actor } from '../access/access.js'
import type { EventBus } from './bus.js'

/** Codes needed to read the data a notice is about (ADR 0002 amended). */
export const noticePrivileges: Record<
  RealtimeEvent['type'],
  readonly PrivilegeCode[]
> = {
  'project.created': ['projects.read'],
  'task.changed': ['projects.read'],
  'project.artifacts.changed': ['projects.read', 'library.read'],
  'inventory.changed': ['inventory.read'],
  'project.materials.changed': ['projects.read', 'inventory.read'],
  'project.materials.consumed': ['projects.read', 'inventory.read'],
  'agent.message.completed': ['ai.chat'],
}

/** Notices about the author's own data: no one else receives them. */
const authorOnly = new Set<RealtimeEvent['type']>(['agent.message.completed'])

interface Options {
  bus: EventBus
  /** Profile the access hook authenticated for the request. */
  profileOf: (request: FastifyRequest) => Profile
  /** The account read again, null once its session or key is gone. */
  currentActor: (request: FastifyRequest) => Promise<Actor | null>
  /** Delay between two session checks, which also keep proxies from closing the stream. */
  heartbeatMs?: number
}

/**
 * One `read` at a time. A caller waits for a read that starts after its
 * call, shared by every call made before it starts: a burst of notices
 * costs two reads of the account, not one each, and none is checked
 * against a read older than itself.
 */
export function sharedReads<T>(read: () => Promise<T>) {
  let reading: Promise<unknown> = Promise.resolve()
  let next: Promise<T> | null = null
  return () => {
    if (!next) {
      const started = reading.then(() => {
        next = null
        return read()
      })
      next = started
      reading = started.catch(() => undefined)
    }
    return next
  }
}

export const maxStreamsPerAccount = 5
/** Consecutive failed session checks that end a stream. */
export const maxFailedChecks = 3

/**
 * Server-Sent Events stream of the notices published on the bus (ADR 0002).
 * Each notice is sent only if `can()`, evaluated again for it, lets the
 * account read its data. The stream ends when the session is no longer
 * valid or the account lost one of the privileges it had when it opened.
 */
export const eventsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { bus, profileOf, currentActor, heartbeatMs = 25_000 },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const streams = new Map<string, Set<ServerResponse>>()

  // Open streams would otherwise keep the HTTP server from closing. Ended
  // streams would leave keep-alive connections behind, so they are destroyed;
  // browsers reconnect to the next instance.
  app.addHook('preClose', async () => {
    for (const own of streams.values())
      for (const response of own) response.destroy()
  })

  app.get(
    '/events',
    { schema: { response: { 401: errorSchema, 429: errorSchema } } },
    async (request, reply) => {
      const { id, privileges } = profileOf(request)
      const own = streams.get(id) ?? new Set<ServerResponse>()
      if (own.size >= maxStreamsPerAccount)
        return reply.status(429).send({ error: { code: 'TOO_MANY_STREAMS' } })
      reply.hijack()
      const response = reply.raw
      own.add(response)
      streams.set(id, own)
      let closed = false
      response.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      })
      response.write('retry: 5000\n\n')

      /** The account still holds every privilege the stream opened with. */
      const intact = (actor: Actor | null): actor is Actor =>
        actor !== null && privileges.every((code) => can(actor, code))
      const freshActor = sharedReads(() => currentActor(request))
      // Notices are checked one after the other, so they keep their order.
      let delivery = Promise.resolve()
      const unsubscribe = bus.subscribe((event) => {
        const actor = freshActor()
        delivery = delivery
          .then(() => actor)
          .then(
            (actor) => {
              if (closed) return
              if (!intact(actor)) return void response.end()
              if (
                noticePrivileges[event.type].every((code) =>
                  can(actor, code),
                ) &&
                (!authorOnly.has(event.type) || event.by === actor.id)
              )
                response.write(`data: ${JSON.stringify(event)}\n\n`)
            },
            (error: unknown) =>
              request.log.warn({ err: error }, 'Event notice check failed'),
          )
      })
      let failures = 0
      const heartbeat = setInterval(() => {
        // A failed check (busy database…) skips this tick. The stream ends
        // when the session is gone or cannot be checked several times in a
        // row, so a revoked session is never served for long.
        freshActor().then(
          (actor) => {
            if (closed) return
            failures = 0
            if (intact(actor)) response.write(': ping\n\n')
            else response.end()
          },
          (error: unknown) => {
            request.log.warn(
              { err: error },
              'Event stream session check failed',
            )
            if (!closed && ++failures >= maxFailedChecks) response.end()
          },
        )
      }, heartbeatMs)

      response.once('close', () => {
        closed = true
        clearInterval(heartbeat)
        unsubscribe()
        own.delete(response)
        if (own.size === 0) streams.delete(id)
      })
    },
  )
}
