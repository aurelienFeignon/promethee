import { gcm } from '@noble/ciphers/aes.js'
import { hexToBytes, managedNonce } from '@noble/ciphers/utils.js'
import { act } from '@testing-library/react-native'
import { eventStream, secureStore } from './api'
import type { Reply } from './api'
import { id } from './workshop'

/** The date of the messages of the tests of the assistant. */
export const at = '2026-12-27T09:00:00.000Z'

/** A stored message, an answer unless told otherwise. */
export const message = (
  n: number,
  fields: Partial<{
    role: 'USER' | 'ASSISTANT'
    content: string
    status: 'STREAMING' | 'COMPLETE' | 'STOPPED' | 'FAILED'
    failure: string | null
    toolCalls: object[]
  }> = {},
) => ({
  id: id(40 + n),
  role: 'ASSISTANT',
  content: '',
  status: 'COMPLETE',
  failure: null,
  toolCalls: [],
  inputTokens: null,
  outputTokens: null,
  createdAt: at,
  ...fields,
})

/**
 * A turn that streams: the stream the test writes, and the start event.
 * `store` keeps the question and the answer as the server does, as the
 * turn ends.
 */
export function streamedTurn(
  store: (...messages: object[]) => void,
  text = 'Et la température ?',
  first = 3,
) {
  const stream = eventStream()
  const user = message(first, { role: 'USER', content: text })
  const reply = message(first + 1, { status: 'STREAMING' })
  return {
    stream,
    user,
    reply,
    start: () =>
      stream.send({
        type: 'start',
        userMessage: user,
        assistantMessage: reply,
      }),
    /** The turn ends: stored, then told by the last event of the stream. */
    finish: async (fields: object) => {
      const final = { ...reply, status: 'COMPLETE', ...fields }
      store(user, final)
      await stream.send({ type: 'end', message: final })
      await stream.end()
    },
    route: { stream } as Reply,
  }
}

/** Waits out the delay that groups the pieces of text. */
export const pieces = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 150))
  })

/** The cache written on the phone, opened with the key of the store. */
export function cacheText() {
  const files = (
    jest.requireMock('expo-file-system') as {
      __files: Map<string, Uint8Array>
    }
  ).__files
  const sealed = files.get('file:///data/documents/promethee-cache.bin')
  const record = JSON.parse(secureStore.get('promethee.cache')!) as {
    key: string
    owner: string
  }
  const owner = Uint8Array.from(record.owner, (char) => char.charCodeAt(0))
  const plain = managedNonce(gcm)(hexToBytes(record.key), owner).decrypt(
    sealed!,
  )
  return String.fromCharCode(...plain)
}
