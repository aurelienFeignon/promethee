import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { startPurge } from './purge'

afterEach(() => vi.useRealTimers())

describe('startPurge', () => {
  it('purges once ready, then at every interval, and logs a failure', async () => {
    vi.useFakeTimers()
    const logs: string[] = []
    const app = Fastify({
      logger: {
        level: 'info',
        stream: { write: (line: string) => void logs.push(line) },
      },
    })
    const purge = vi
      .fn()
      .mockResolvedValueOnce({ accounts: 1, invitations: 0, events: 0 })
      .mockRejectedValueOnce(new Error('SQLITE_BUSY'))
      .mockResolvedValue({ accounts: 0, invitations: 0, events: 0 })
    const agent = vi.fn().mockResolvedValue({ conversations: 2, usage: 0 })
    startPurge(app, [{ purge }, { purge: agent }], 1000)
    await app.ready()
    expect(purge).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1000)
    expect(purge).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1000)
    expect(purge).toHaveBeenCalledTimes(3)
    await app.close()
    await vi.advanceTimersByTimeAsync(5000)
    expect(purge).toHaveBeenCalledTimes(3)
    // A failed purge leaves the next repository to run.
    expect(agent).toHaveBeenCalledTimes(3)
    expect(logs.join('')).toMatch(/"conversations":2/)
    expect(logs.join('')).toMatch(/Purge done/)
    expect(logs.join('')).toMatch(/Purge failed/)
  })
})
