import type { FastifyRequest } from 'fastify'
import type { Profile, RealtimeEvent } from '@promethee/contracts'

export type EventListener = (event: RealtimeEvent) => void

export interface EventBus {
  publish: (event: RealtimeEvent) => void
  /** Registers a listener and returns the function that removes it. */
  subscribe: (listener: EventListener) => () => void
}

/**
 * In-memory broadcast for the single API instance (ADR 0002). Delivery is
 * synchronous; a failing listener does not prevent the others from running.
 */
export function createEventBus(logger?: {
  error: (details: { err: unknown }, message: string) => void
}): EventBus {
  const listeners = new Set<EventListener>()
  return {
    publish(event) {
      for (const listener of [...listeners]) {
        try {
          listener(event)
        } catch (error) {
          logger?.error({ err: error }, 'Event listener failed')
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/** A notice before it is signed by the profile that wrote. */
export type Notice = RealtimeEvent extends infer Event
  ? Event extends RealtimeEvent
    ? Omit<Event, 'by'>
    : never
  : never

/**
 * Returns the function that publishes a notice signed by the caller. Routes
 * call it once the write succeeded, never on a refusal.
 */
export function notifier(
  events: EventBus,
  profileOf: (request: FastifyRequest) => Profile,
) {
  return (request: FastifyRequest, event: Notice) =>
    events.publish({ ...event, by: profileOf(request).id } as RealtimeEvent)
}
