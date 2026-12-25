import type { ServerResponse } from 'node:http'
import type { FastifyInstance, FastifyReply } from 'fastify'

/** The headers of every Server-Sent Events stream of the API. */
export const eventStreamHeaders = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-store, no-transform',
  Connection: 'keep-alive',
  // Nginx and its likes would hold the stream back without it.
  'X-Accel-Buffering': 'no',
}

/** An open stream: its events as JSON, its end. */
export interface EventStream {
  response: ServerResponse
  send: (event: unknown) => void
  end: () => void
}

/**
 * The Server-Sent Events streams of a plugin (ADR 0002): each opens on a
 * hijacked reply, sends a comment every `heartbeatMs` that keeps the
 * proxies open, then runs `onTick`. Open streams would keep the HTTP
 * server from closing: they are destroyed as it closes.
 */
export function eventStreams(app: FastifyInstance) {
  const open = new Set<ServerResponse>()
  app.addHook('preClose', async () => {
    for (const response of open) response.destroy()
  })

  return {
    open(
      reply: FastifyReply,
      {
        heartbeatMs,
        onTick,
        onClose,
      }: {
        heartbeatMs: number
        onTick?: () => void
        /** Once, when the stream closes, whoever closes it. */
        onClose?: () => void
      },
    ): EventStream {
      reply.hijack()
      const response = reply.raw
      response.writeHead(200, eventStreamHeaders)
      open.add(response)
      const heartbeat = setInterval(() => {
        // A write after a cut goes nowhere, without an error.
        response.write(': ping\n\n')
        onTick?.()
      }, heartbeatMs)
      const closed = () => {
        open.delete(response)
        clearInterval(heartbeat)
        onClose?.()
      }
      // A client gone before the hijack never emits `close` again.
      if (response.destroyed) queueMicrotask(closed)
      else response.once('close', closed)
      return {
        response,
        send: (event) =>
          void response.write(`data: ${JSON.stringify(event)}\n\n`),
        end: () => {
          clearInterval(heartbeat)
          response.end()
        },
      }
    },
  }
}
