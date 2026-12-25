import { describe, expect, it, vi } from 'vitest'
import type { RealtimeEvent } from '@promethee/contracts'
import { createEventBus } from './bus'
import { sharedReads } from './routes'

const event: RealtimeEvent = {
  type: 'project.created',
  projectId: '4b0b3c52-0a39-4d4c-9f4c-0d5d7b8f6a01',
  by: '4b0b3c52-0a39-4d4c-9f4c-0d5d7b8f6a02',
}

describe('event bus', () => {
  it('delivers each event to the current listeners only', () => {
    const bus = createEventBus()
    const first = vi.fn()
    const second = vi.fn()
    const unsubscribe = bus.subscribe(first)
    bus.subscribe(second)

    bus.publish(event)
    unsubscribe()
    bus.publish({ ...event, type: 'project.artifacts.changed' })

    expect(first).toHaveBeenCalledExactlyOnceWith(event)
    expect(second).toHaveBeenCalledTimes(2)
  })

  it('keeps notifying the other listeners when one throws and logs the failure', () => {
    const failure = new Error('Stream closed')
    const logger = { error: vi.fn() }
    const bus = createEventBus(logger)
    const after = vi.fn()
    bus.subscribe(() => {
      throw failure
    })
    bus.subscribe(after)

    bus.publish(event)

    expect(after).toHaveBeenCalledExactlyOnceWith(event)
    expect(logger.error).toHaveBeenCalledExactlyOnceWith(
      { err: failure },
      'Event listener failed',
    )

    const silent = createEventBus()
    silent.subscribe(() => {
      throw failure
    })
    expect(() => silent.publish(event)).not.toThrow()
  })
})

describe('sharedReads', () => {
  it('shares one read between the calls made before it starts', async () => {
    let reads = 0
    const gates: (() => void)[] = []
    const shared = sharedReads(
      () =>
        new Promise<number>((resolve) => {
          const count = ++reads
          gates.push(() => resolve(count))
        }),
    )
    const first = shared()
    await Promise.resolve()
    // The first read runs: the next calls wait for a second one, shared.
    const [second, third] = [shared(), shared()]
    expect(second).toBe(third)
    await expect.poll(() => gates.length).toBe(1)
    gates[0]!()
    expect(await first).toBe(1)
    await expect.poll(() => gates.length).toBe(2)
    gates[1]!()
    expect(await second).toBe(2)
    expect(reads).toBe(2)
  })

  it('reads again after a failed read', async () => {
    let fail = true
    const shared = sharedReads(async () => {
      if (fail) throw new Error('SQLITE_BUSY')
      return 'ok'
    })
    await expect(shared()).rejects.toThrow('SQLITE_BUSY')
    fail = false
    await expect(shared()).resolves.toBe('ok')
  })
})
