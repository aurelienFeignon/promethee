import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  agentConversationKey,
  agentConversationsKey,
  agentUsageKey,
  credentialsKey,
  infoKey,
  streamingPoll,
} from '@promethee/api-client'
import { reads } from '../cache'
import { foreground } from '../focus'
import type { Learner } from '../learning/queries'
import { profileQuery } from '../session/useSession'

/**
 * Queries of the assistant, the adult's and the child's, with the keys of
 * the site (`apps/web/src/features/assistant`). None is ever kept on the
 * phone (ADR 0004, amended 25/12/2026): the assistant needs the network,
 * and its conversations stay on the server only.
 */

/** Whether the server holds a keyring key, as `GET /info` tells. */
export function useAiAvailable({ client }: Learner) {
  return useQuery({
    queryKey: infoKey,
    queryFn: ({ signal }) => client.getInfo(signal),
    select: (info) => info.aiAvailable,
    retry: false,
  })
}

/**
 * The adult's provider keys: name, provider and dates, never the key nor
 * a part of it. They are typed, replaced and deleted on the site.
 */
export function useCredentials({ client, userId }: Learner, enabled = true) {
  return useQuery({
    queryKey: credentialsKey(userId),
    queryFn: ({ signal }) => client.listCredentials(signal),
    enabled,
  })
}

/**
 * The latest conversations, newest first. Read again in the foreground:
 * another device may have opened one.
 */
export function useConversations({ client, userId }: Learner, enabled = true) {
  return useQuery({
    queryKey: agentConversationsKey(userId),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.listAgentConversations(signal),
    enabled,
    ...foreground,
  })
}

/**
 * One conversation and its messages. Back in the foreground, REST reads it
 * again: a turn cut while the app was away shows what the server stored.
 * `streaming` stops the polling while this phone reads the stream itself.
 */
export function useConversation(
  { client, userId }: Learner,
  id: string | null,
  streaming: boolean,
  enabled = true,
) {
  return useQuery({
    queryKey: agentConversationKey(userId, id ?? ''),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.getAgentConversation(id!, signal),
    enabled: enabled && Boolean(id),
    ...foreground,
    refetchInterval: (query) =>
      !streaming && streamingPoll(query.state.data?.messages ?? [], Date.now()),
  })
}

/** Messages sent today out of the daily limit. */
export function useUsage({ client, userId }: Learner, enabled = true) {
  return useQuery({
    queryKey: agentUsageKey(userId),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.getAgentUsage(signal),
    enabled,
    ...foreground,
  })
}

/**
 * The child's own assistant, as the profile tells it, the same source as
 * the site (ADR 0006, T5): null while no parent opened it, with its mode
 * and the child's agreement otherwise. The profile is read again as the
 * screen opens and back in the foreground: a grant withdrawn, a mode
 * changed or a notice replaced show at once. `assistant` stays undefined
 * until that first read succeeds, the profile on the phone being kept
 * without it (`keptProfileData`).
 */
export function useOwnAssistant({ client }: Learner) {
  const [since] = useState(Date.now)
  const profile = useQuery({
    ...profileQuery(client),
    // Fresh for 5 minutes elsewhere, read again here all the same.
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  })
  const fresh = profile.dataUpdatedAt >= since
  return {
    profile,
    /** The read of the profile since the screen opened failed. */
    failed: !fresh && profile.isError && profile.errorUpdatedAt >= since,
    assistant: fresh ? (profile.data?.assistant ?? null) : undefined,
  }
}
