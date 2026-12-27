import { describe, expect, it, vi } from 'vitest'
import { toActor } from '../access/access'
import type { ActorRecord } from '../access/access'
import { missingLessons } from '../curriculum/lesson-gate'
import { missingPrintLessons } from './lesson'

describe('the lessons first (D6)', () => {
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
      getQuizPass: vi.fn(async () => null),
    }
    expect(await missingPrintLessons(curriculum as never, child)).toEqual({
      missing: ['rules', 'start', 'slicing'],
      path: '/paths/my-first-print/modules/meet-the-machine/lessons/hello-printer',
    })
    expect(curriculum.getCompletion).not.toHaveBeenCalled()
    expect(
      await missingPrintLessons(curriculum as never, toActor(record('PARENT'))),
    ).toBeNull()
    expect(curriculum.findPublishedLessonId).toHaveBeenCalledTimes(5)
  })

  it('takes one lesson of a need, and links to one the child can open', async () => {
    // Only « Premiers pas » is published; its rules are done.
    const curriculum = {
      findPublishedLessonId: vi.fn(
        async (course: string, _m, lesson: string) =>
          course === '3d-printer-start' ? { id: lesson } : null,
      ),
      getCompletion: vi.fn(async (_user: string, lesson: string) =>
        lesson === 'workshop-rules' ? { completedAt: new Date() } : null,
      ),
      getQuizPass: vi.fn(async () => null),
    }
    expect(await missingPrintLessons(curriculum as never, child)).toEqual({
      missing: ['start', 'slicing'],
      path: '/paths/3d-printer-start/modules/first-print/lessons/print-preloaded-model',
    })
  })

  it('links past a need whose lessons are not published yet', async () => {
    const needs = [
      {
        id: 'first',
        lessons: [{ courseSlug: 'c', moduleSlug: 'm', lessonSlug: 'draft' }],
      },
      {
        id: 'second',
        lessons: [{ courseSlug: 'c', moduleSlug: 'm', lessonSlug: 'live' }],
      },
    ] as const
    const curriculum = {
      findPublishedLessonId: vi.fn(async (_c, _m, lesson: string) =>
        lesson === 'live' ? { id: lesson } : null,
      ),
      getCompletion: vi.fn(async () => null),
      getQuizPass: vi.fn(async () => null),
    }
    expect(await missingLessons(curriculum as never, child, needs)).toEqual({
      missing: ['first', 'second'],
      path: '/paths/c/modules/m/lessons/live',
    })
  })

  it('asks for the quiz of a completed lesson once it is published', async () => {
    const needs = [
      {
        id: 'quiz',
        lessons: [{ courseSlug: 'c', moduleSlug: 'm', lessonSlug: 'quiz' }],
      },
      {
        id: 'plain',
        lessons: [{ courseSlug: 'c', moduleSlug: 'm', lessonSlug: 'plain' }],
      },
    ] as const
    let passed = false
    const curriculum = {
      findPublishedLessonId: vi.fn(async (_c, _m, lesson: string) => ({
        id: lesson,
      })),
      // Both lessons are completed; only the first one has a quiz.
      getCompletion: vi.fn(async () => ({ completedAt: new Date() })),
      getQuizPass: vi.fn(async (_user: string, lesson: string) =>
        lesson === 'quiz'
          ? { results: passed ? [{ passedAt: new Date() }] : [] }
          : null,
      ),
    }
    // Completed without its quiz passed: the link leads to the lesson,
    // where the quiz is.
    expect(await missingLessons(curriculum as never, child, needs)).toEqual({
      missing: ['quiz'],
      path: '/paths/c/modules/m/lessons/quiz',
    })
    passed = true
    expect(await missingLessons(curriculum as never, child, needs)).toBeNull()
  })

  it('asks for the completion of a lesson whose quiz is passed', async () => {
    const needs = [
      {
        id: 'quiz',
        lessons: [{ courseSlug: 'c', moduleSlug: 'm', lessonSlug: 'quiz' }],
      },
    ] as const
    const curriculum = {
      findPublishedLessonId: vi.fn(async () => ({ id: 'quiz' })),
      getCompletion: vi.fn(async () => null),
      getQuizPass: vi.fn(async () => ({ results: [{ passedAt: new Date() }] })),
    }
    expect(await missingLessons(curriculum as never, child, needs)).toEqual({
      missing: ['quiz'],
      path: '/paths/c/modules/m/lessons/quiz',
    })
  })
})
