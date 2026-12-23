import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { realtimeEventSchema } from '@promethee/api-client'
import type { RealtimeEvent } from '@promethee/api-client'

/** Delay before opening a new stream once the browser has given up. */
export const reopenDelayMs = 5_000

function queryKeyOf(event: RealtimeEvent, userId: string) {
  switch (event.type) {
    case 'project.created':
      return ['projects', userId]
    case 'task.changed':
      return ['project-board', userId, event.projectId]
    case 'project.artifacts.changed':
      return ['project-artifacts', userId, event.projectId]
  }
}

function parse(data: unknown) {
  try {
    const result = realtimeEventSchema.safeParse(JSON.parse(String(data)))
    return result.success ? result.data : null
  } catch {
    return null
  }
}

/**
 * Listens to the realtime notices of the API while a profile is signed in
 * and refreshes the matching queries (ADR 0002). Missed notices are not
 * replayed: after an interruption, every active query is refreshed.
 */
export function useRealtimeEvents(userId: string | undefined, url: string) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!userId) return
    const user = userId
    let source: EventSource
    let interrupted = false
    let reopen: ReturnType<typeof setTimeout> | undefined

    function open() {
      source = new EventSource(url, { withCredentials: true })
      source.onopen = () => {
        if (!interrupted) return
        interrupted = false
        void queryClient.invalidateQueries({ type: 'active' })
      }
      source.onerror = () => {
        interrupted = true
        // The browser retries by itself unless the response was refused
        // (proxy error during a restart, session limit…).
        if (source.readyState === EventSource.CLOSED)
          reopen = setTimeout(open, reopenDelayMs)
      }
      source.onmessage = ({ data }) => {
        const event = parse(data)
        if (event)
          void queryClient.invalidateQueries({
            queryKey: queryKeyOf(event, user),
          })
      }
    }

    open()
    return () => {
      clearTimeout(reopen)
      source.close()
    }
  }, [queryClient, userId, url])
}
