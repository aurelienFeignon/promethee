import { describe, expect, it, vi } from 'vitest'
import { toActor } from '../access/access'
import type { ActorRecord } from '../access/access'
import { missingLessons } from '../curriculum/lesson-gate'
import { missingPrintLessons } from './lesson'

/** A lesson as the gate reads it: completed or not, with a quiz or not. */
const gate = ({
  completed = false,
  quiz,
}: {
  completed?: boolean
  quiz?: 'passed' | 'not passed'
}) => ({
  completions: completed ? [{ completedAt: new Date() }] : [],
  quiz: quiz
    ? { results: quiz === 'passed' ? [{ passedAt: new Date() }] : [] }
    : null,
})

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
    const curriculum = { findLessonGate: vi.fn(async () => null) }
    expect(await missingPrintLessons(curriculum as never, child)).toEqual({
      missing: ['rules', 'start', 'slicing'],
      path: '/paths/my-first-print/modules/meet-the-machine/lessons/hello-printer',
    })
    expect(
      await missingPrintLessons(curriculum as never, toActor(record('PARENT'))),
    ).toBeNull()
    // One query per lesson, for the child only.
    expect(curriculum.findLessonGate).toHaveBeenCalledTimes(5)
  })

  it('takes one lesson of a need, and links to one the child can open', async () => {
    // Only « Premiers pas » is published; its rules are done.
    const curriculum = {
      findLessonGate: vi.fn(async (course: string, _m, lesson: string) =>
        course === '3d-printer-start'
          ? gate({ completed: lesson === 'workshop-rules' })
          : null,
      ),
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
      findLessonGate: vi.fn(async (_c, _m, lesson: string) =>
        lesson === 'live' ? gate({}) : null,
      ),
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
    // Both lessons are completed; only the first one has a quiz.
    const curriculum = {
      findLessonGate: vi.fn(async (_c, _m, lesson: string) =>
        lesson === 'quiz'
          ? gate({ completed: true, quiz: passed ? 'passed' : 'not passed' })
          : gate({ completed: true }),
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
      findLessonGate: vi.fn(async () => gate({ quiz: 'passed' })),
    }
    expect(await missingLessons(curriculum as never, child, needs)).toEqual({
      missing: ['quiz'],
      path: '/paths/c/modules/m/lessons/quiz',
    })
  })
})
