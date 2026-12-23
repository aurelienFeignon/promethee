import type { ServerResponse } from 'node:http'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { errorSchema } from '@promethee/contracts'
import type { Profile } from '@promethee/contracts'
import { requireProfile } from '../auth/require-profile.js'
import type { EventBus } from './bus.js'

interface Options {
  bus: EventBus
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
  /** Delay between two session checks, which also keep proxies from closing the stream. */
  heartbeatMs?: number
}

export const maxStreamsPerAccount = 5
/** Consecutive failed session checks that end a stream. */
export const maxFailedChecks = 3

/**
 * Server-Sent Events stream of the notices published on the bus (ADR 0002).
 * The stream ends when the session is no longer valid.
 */
export const eventsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { bus, getProfile, heartbeatMs = 25_000 },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)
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
      const { id } = profileOf(request)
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

      const unsubscribe = bus.subscribe((event) => {
        response.write(`data: ${JSON.stringify(event)}\n\n`)
      })
      let failures = 0
      const heartbeat = setInterval(() => {
        // A failed check (busy database…) skips this tick. The stream ends
        // when the session is gone or cannot be checked several times in a
        // row, so a revoked session is never served for long.
        getProfile(request).then(
          (profile) => {
            if (closed) return
            failures = 0
            if (profile) response.write(': ping\n\n')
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
