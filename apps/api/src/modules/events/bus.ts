import type { RealtimeEvent } from '@promethee/contracts'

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
