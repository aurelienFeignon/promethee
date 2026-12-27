import { useQuery } from '@tanstack/react-query'
import {
  agentConversationKey,
  agentConversationsKey,
  agentUsageKey,
  credentialsKey,
} from '@promethee/api-client'
import type { AgentMessage } from '@promethee/api-client'
import { reads } from '../cache'
import type { Learner } from '../learning/queries'

/**
 * Queries of the adult's assistant, with the keys of the site
 * (`apps/web/src/features/assistant`). None is ever kept on the phone
 * (ADR 0004, amended 25/12/2026): the assistant needs the network, and
 * its conversations stay on the server only.
 */

/** Whether the server holds a keyring key, as `GET /info` tells. */
export function useAiAvailable({ client }: Learner) {
  return useQuery({
    queryKey: ['info'],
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
export function useConversations({ client, userId }: Learner) {
  return useQuery({
    queryKey: agentConversationsKey(userId),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.listAgentConversations(signal),
    refetchOnWindowFocus: true,
  })
}

/** Longest wait for a turn that streams elsewhere: past it, reads stop. */
export const streamingPollMs = 90_000

/**
 * Delay of the next read of a conversation whose turn streams elsewhere
 * (another device, or a stream this phone lost), or false: none streams,
 * or it began too long ago to still run. As on the site.
 */
export function streamingPoll(messages: AgentMessage[], now: number) {
  const streaming = messages.find(({ status }) => status === 'STREAMING')
  return streaming && now - Date.parse(streaming.createdAt) < streamingPollMs
    ? 2000
    : false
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
) {
  return useQuery({
    queryKey: agentConversationKey(userId, id ?? ''),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.getAgentConversation(id!, signal),
    enabled: Boolean(id),
    refetchOnWindowFocus: true,
    refetchInterval: (query) =>
      !streaming && streamingPoll(query.state.data?.messages ?? [], Date.now()),
  })
}

/** Messages sent today out of the daily limit. */
export function useUsage({ client, userId }: Learner) {
  return useQuery({
    queryKey: agentUsageKey(userId),
    ...reads('ai.chat'),
    queryFn: ({ signal }) => client.getAgentUsage(signal),
    refetchOnWindowFocus: true,
  })
}
