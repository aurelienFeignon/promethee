import { describe, expect, it, vi } from 'vitest'
import { toActor } from '../access/access'
import type { ActorRecord } from '../access/access'
import { keepVerdict } from './routes'
import { slicingLessonRequired } from './lesson'
import type { ServerMeshCheck } from '../artifacts/mesh-check'

describe('the slicing lesson first (D6)', () => {
  const record = (role: string): ActorRecord => ({
    id: role,
    role,
    status: 'ACTIVE',
    isOperator: false,
    householdId: 'household',
    guardians: [],
    wards: [],
    privileges: [],
  })
  const child = toActor(record('CHILD'))

  it('counts a lesson not published as not done, and never asks an adult', async () => {
    const curriculum = {
      findPublishedLessonId: vi.fn(async () => null),
      getCompletion: vi.fn(async () => null),
    }
    expect(await slicingLessonRequired(curriculum as never, child)).toBe(true)
    expect(curriculum.getCompletion).not.toHaveBeenCalled()
    expect(
      await slicingLessonRequired(
        curriculum as never,
        toActor(record('PARENT')),
      ),
    ).toBe(false)
    expect(curriculum.findPublishedLessonId).toHaveBeenCalledOnce()
  })
})

describe('the verdicts kept of the slips', () => {
  const passed: ServerMeshCheck = { ok: true, triangles: 12, size: [1, 1, 1] }

  it('keeps a verdict only, the oldest dropped past the bound', () => {
    const checks = new Map<string, ServerMeshCheck>()
    keepVerdict(checks, 'busy', 'busy')
    keepVerdict(checks, 'failed', {
      ok: false,
      code: 'CHECK_FAILED',
      reason: 'timeout',
    })
    expect(checks.size).toBe(0)
    keepVerdict(checks, 'a', passed, 2)
    keepVerdict(
      checks,
      'b',
      { ok: false, code: 'NOT_MANIFOLD', reason: 'NotManifold' },
      2,
    )
    keepVerdict(checks, 'c', passed, 2)
    expect([...checks.keys()]).toEqual(['b', 'c'])
  })
})
