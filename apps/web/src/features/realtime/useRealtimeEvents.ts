import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'
import { realtimeEventSchema } from '@promethee/api-client'
import type { RealtimeEvent } from '@promethee/api-client'
import { inventoryKeys } from '../inventory/useInventory'
import { allMaterialsKey, materialsKey } from '../materials/useMaterials'
import { projectBoardKey } from '../projects/ProjectBoard'
import {
  agentConversationKey,
  agentConversationsKey,
  agentUsageKey,
} from '@promethee/api-client'

/** First delay before opening a new stream once the browser has given up. */
export const reopenDelayMs = 5_000
/** Longest delay between two refused streams (session limit, proxy error). */
export const maxReopenDelayMs = 5 * 60_000

/** Delay before the given consecutive reopening, doubled each time. */
export function reopenDelay(attempt: number) {
  return Math.min(reopenDelayMs * 2 ** (attempt - 1), maxReopenDelayMs)
}

function queryKeysOf(event: RealtimeEvent, userId: string): QueryKey[] {
  switch (event.type) {
    case 'project.created':
      return [['projects', userId]]
    case 'task.changed':
      return [projectBoardKey(userId, event.projectId)]
    case 'project.artifacts.changed':
      return [['project-artifacts', userId, event.projectId]]
    case 'project.materials.changed':
      return [materialsKey(userId, event.projectId)]
    // A stock read by every bill changed: their statuses follow it.
    case 'inventory.changed':
    case 'project.materials.consumed':
      return [...inventoryKeys(userId), allMaterialsKey(userId)]
    // A turn of the assistant ended, maybe in another tab.
    case 'agent.message.completed':
      return [
        agentConversationKey(userId, event.conversationId),
        agentConversationsKey(userId),
        agentUsageKey(userId),
      ]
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
export function useRealtimeEvents({
  userId,
  url,
  sessionKey,
}: {
  userId: string | undefined
  url: string
  /** Query holding the profile, or null once signed out. */
  sessionKey: QueryKey
}) {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!userId) return
    const user = userId
    let source: EventSource
    let interrupted = false
    let refused = 0
    let stopped = false
    let reopen: ReturnType<typeof setTimeout> | undefined

    // A refused stream may mean that the session ended: the session query
    // decides, and signing out unmounts this hook.
    async function retry() {
      await queryClient.refetchQueries({ queryKey: sessionKey })
      if (!stopped && queryClient.getQueryData(sessionKey)) open()
    }

    function open() {
      source = new EventSource(url, { withCredentials: true })
      source.onopen = () => {
        refused = 0
        if (!interrupted) return
        interrupted = false
        void queryClient.invalidateQueries({ type: 'active' })
      }
      source.onerror = () => {
        interrupted = true
        // The browser retries by itself unless the response was refused
        // (expired session, session limit, proxy error during a restart…).
        if (source.readyState === EventSource.CLOSED)
          reopen = setTimeout(() => void retry(), reopenDelay(++refused))
      }
      source.onmessage = ({ data }) => {
        const event = parse(data)
        if (event)
          for (const queryKey of queryKeysOf(event, user))
            void queryClient.invalidateQueries({ queryKey })
      }
    }

    open()
    return () => {
      stopped = true
      clearTimeout(reopen)
      source.close()
    }
  }, [queryClient, userId, url, sessionKey])
}
