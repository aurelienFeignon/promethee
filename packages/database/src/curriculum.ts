import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import type {
  CourseSource,
  ExerciseChoice,
  ExerciseSource,
  PracticalStage,
  QuizAnswers,
  QuizSource,
} from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'
import { artifactMetadata } from './artifacts.js'
import { retryOnUniqueViolation } from './unique.js'

const realizationFields = {
  attachedAt: true,
  artifact: { select: artifactMetadata },
} as const

function translations<T extends object>({ fr, en }: { fr: T; en?: T }) {
  return [{ locale: 'fr', ...fr }, ...(en ? [{ locale: 'en', ...en }] : [])]
}

export function courseDigest(source: CourseSource) {
  return createHash('sha256').update(JSON.stringify(source)).digest('hex')
}

function lessonCreate(
  lesson: CourseSource['modules'][number]['lessons'][number],
  position: number,
) {
  return {
    slug: lesson.slug,
    minutes: lesson.minutes,
    position,
    translations: { create: translations(lesson.translations) },
  }
}

function moduleCreate(
  module: CourseSource['modules'][number],
  position: number,
) {
  return {
    slug: module.slug,
    position,
    translations: { create: translations(module.translations) },
    lessons: { create: module.lessons.map(lessonCreate) },
  }
}

const locales = ['fr', 'en'] as const

function audienceColumns({ audience }: CourseSource) {
  return { minAge: audience?.minAge ?? null, maxAge: audience?.maxAge ?? null }
}

/** Structure that a revision must keep; the audience may change. */
function courseOutline(source: CourseSource) {
  return {
    ...source,
    audience: null,
    modules: source.modules.map((module) => ({
      ...module,
      lessons: module.lessons.map((lesson) => ({
        slug: lesson.slug,
        minutes: lesson.minutes,
        translations: locales.map((locale) => {
          const text = lesson.translations[locale]
          return (
            text && {
              title: text.title,
              steps: text.steps.map(({ title }) => title),
            }
          )
        }),
      })),
    })),
  }
}

export function createCurriculumRepository(client: PrismaClient) {
  return {
    listPublished: (now: Date) =>
      client.course.findMany({
        where: { publishedAt: { lte: now } },
        orderBy: { slug: 'asc' },
        include: { translations: true },
      }),
    getPublished: (slug: string, now: Date) =>
      client.course.findUnique({
        where: { slug, publishedAt: { lte: now } },
        include: {
          translations: true,
          modules: {
            orderBy: { position: 'asc' },
            include: {
              translations: true,
              lessons: {
                orderBy: { position: 'asc' },
                include: {
                  translations: { select: { title: true, locale: true } },
                },
              },
            },
          },
        },
      }),
    /**
     * Published courses in order with, for each lesson, only the given
     * learner's completion, bookmark and exercise answer.
     */
    listProgress: (userId: string, now: Date) =>
      client.course.findMany({
        where: { publishedAt: { lte: now } },
        orderBy: { slug: 'asc' },
        select: {
          slug: true,
          modules: {
            orderBy: { position: 'asc' },
            select: {
              slug: true,
              lessons: {
                orderBy: { position: 'asc' },
                select: {
                  id: true,
                  slug: true,
                  completions: {
                    where: { userId },
                    select: { completedAt: true },
                  },
                  bookmarks: {
                    where: { userId },
                    select: { step: true, updatedAt: true },
                  },
                  exercise: {
                    select: {
                      results: {
                        where: { userId },
                        select: { answeredAt: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    /** Texts of a lesson and of its module and course, to resume it. */
    getResumeLesson: (lessonId: string) =>
      client.lesson.findUnique({
        where: { id: lessonId },
        select: {
          slug: true,
          minutes: true,
          translations: { select: { locale: true, title: true, steps: true } },
          module: {
            select: {
              slug: true,
              translations: { select: { locale: true, title: true } },
              course: {
                select: {
                  slug: true,
                  translations: { select: { locale: true, title: true } },
                },
              },
            },
          },
        },
      }),
    getPublishedLesson: (
      courseSlug: string,
      moduleSlug: string,
      slug: string,
      now: Date,
    ) =>
      client.lesson.findFirst({
        where: {
          slug,
          module: {
            slug: moduleSlug,
            course: { slug: courseSlug, publishedAt: { lte: now } },
          },
        },
        include: { translations: true },
      }),
    listCompletions: (userId: string, now: Date, skip: number, take: number) =>
      client.lessonCompletion.findMany({
        where: {
          userId,
          lesson: { module: { course: { publishedAt: { lte: now } } } },
        },
        orderBy: [{ completedAt: 'desc' }, { lessonId: 'asc' }],
        skip,
        take,
        select: {
          completedAt: true,
          lesson: {
            select: {
              slug: true,
              translations: { select: { title: true, locale: true } },
              module: {
                select: { slug: true, course: { select: { slug: true } } },
              },
              realizations: {
                where: { userId },
                select: { artifact: { select: { filename: true } } },
              },
            },
          },
        },
      }),
    findPublishedLessonId: (
      courseSlug: string,
      moduleSlug: string,
      slug: string,
      now: Date,
    ) =>
      client.lesson.findFirst({
        where: {
          slug,
          module: {
            slug: moduleSlug,
            course: { slug: courseSlug, publishedAt: { lte: now } },
          },
        },
        select: { id: true },
      }),
    /**
     * What the lessons first of a tool read of a lesson, in one query: null
     * when it is not published, else the completion of `userId` and, when
     * the lesson has a quiz, whether `userId` passed it.
     */
    findLessonGate: (
      courseSlug: string,
      moduleSlug: string,
      slug: string,
      userId: string,
      now: Date,
    ) =>
      client.lesson.findFirst({
        where: {
          slug,
          module: {
            slug: moduleSlug,
            course: { slug: courseSlug, publishedAt: { lte: now } },
          },
        },
        select: {
          completions: { where: { userId }, select: { completedAt: true } },
          quiz: {
            select: {
              results: {
                where: { userId, passedAt: { not: null } },
                select: { passedAt: true },
              },
            },
          },
        },
      }),
    /**
     * The published lessons of `refs`, by their slugs, in one read: the
     * ones a plan links to (T6). A reference not published is absent.
     */
    findPublishedLessons: (
      refs: readonly {
        courseSlug: string
        moduleSlug: string
        lessonSlug: string
      }[],
      now: Date,
    ) =>
      refs.length === 0
        ? Promise.resolve([])
        : client.lesson.findMany({
            where: {
              OR: refs.map(({ courseSlug, moduleSlug, lessonSlug }) => ({
                slug: lessonSlug,
                module: {
                  slug: moduleSlug,
                  course: { slug: courseSlug, publishedAt: { lte: now } },
                },
              })),
            },
            select: {
              id: true,
              slug: true,
              module: {
                select: { slug: true, course: { select: { slug: true } } },
              },
            },
          }),
    getRealization: (userId: string, lessonId: string) =>
      client.lessonRealization.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
        select: realizationFields,
      }),
    /** Only the uploader can present a file as their realization. */
    async saveRealization(
      userId: string,
      lessonId: string,
      artifactId: string,
    ) {
      const artifact = await client.artifact.findUnique({
        where: { id: artifactId },
        select: { uploadedById: true },
      })
      if (!artifact) return { reason: 'NOT_FOUND' } as const
      if (artifact.uploadedById !== userId)
        return { reason: 'FORBIDDEN' } as const
      const realization = await client.lessonRealization.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId, artifactId },
        update: { artifactId, attachedAt: new Date() },
        select: realizationFields,
      })
      return { realization } as const
    },
    removeRealization: (userId: string, lessonId: string) =>
      client.lessonRealization.deleteMany({ where: { userId, lessonId } }),
    listRewardCompletions: (userId: string, now: Date) =>
      client.lessonCompletion.findMany({
        where: {
          userId,
          lesson: { module: { course: { publishedAt: { lte: now } } } },
        },
        select: {
          completedAt: true,
          lesson: {
            select: {
              module: {
                select: { slug: true, course: { select: { slug: true } } },
              },
            },
          },
        },
      }),
    getCompletion: (userId: string, lessonId: string) =>
      client.lessonCompletion.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
        select: { completedAt: true },
      }),
    completeLesson: (userId: string, lessonId: string) =>
      client.lessonCompletion.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId },
        update: {},
        select: { completedAt: true },
      }),
    getPracticalReview: (learnerId: string, lessonId: string) =>
      client.practicalReview.findUnique({
        where: { learnerId_lessonId: { learnerId, lessonId } },
        select: { reviewedAt: true, masteredAt: true },
      }),
    /** Children who may be reviewed; `childIds` narrows them (guardian). */
    listPracticalCandidates: (lessonId: string, childIds: string[] | null) =>
      client.user.findMany({
        where: {
          role: 'CHILD',
          status: 'ACTIVE',
          ...(childIds && { id: { in: childIds } }),
          completions: { some: { lessonId } },
          exerciseResults: {
            some: { lessonId, firstCorrectAt: { not: null } },
          },
        },
        select: {
          id: true,
          displayName: true,
          practicalReviews: {
            where: { lessonId },
            take: 1,
            select: { reviewedAt: true, masteredAt: true },
          },
        },
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      }),
    async reviewPracticalWork(
      learnerId: string,
      lessonId: string,
      reviewerId: string,
      stage: PracticalStage,
    ) {
      return client.$transaction(async (transaction) => {
        const eligible = await transaction.user.findUnique({
          where: {
            id: learnerId,
            role: 'CHILD',
            completions: { some: { lessonId } },
            exerciseResults: {
              some: { lessonId, firstCorrectAt: { not: null } },
            },
          },
          select: { id: true },
        })
        if (!eligible) return null
        if (stage === 'MASTERY') {
          await transaction.practicalReview.updateMany({
            where: { learnerId, lessonId, masteredAt: null },
            data: { masteredAt: new Date(), masteredById: reviewerId },
          })
          return transaction.practicalReview.findUnique({
            where: { learnerId_lessonId: { learnerId, lessonId } },
            select: { reviewedAt: true, masteredAt: true },
          })
        }
        return transaction.practicalReview.upsert({
          where: { learnerId_lessonId: { learnerId, lessonId } },
          create: { learnerId, lessonId, reviewerId },
          update: {},
          select: { reviewedAt: true, masteredAt: true },
        })
      })
    },
    getBookmark: (userId: string, lessonId: string) =>
      client.lessonBookmark.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
        select: { step: true, furthestStep: true },
      }),
    async saveBookmark(userId: string, lessonId: string, step: number) {
      const where = { userId_lessonId: { userId, lessonId } }
      // One batch keeps the furthest step monotonic under concurrent saves.
      const [, , bookmark] = await client.$transaction([
        client.lessonBookmark.upsert({
          where,
          create: { userId, lessonId, step, furthestStep: step },
          update: { step },
        }),
        client.lessonBookmark.updateMany({
          where: { userId, lessonId, furthestStep: { lt: step } },
          data: { furthestStep: step },
        }),
        client.lessonBookmark.findUniqueOrThrow({
          where,
          select: { step: true, furthestStep: true },
        }),
      ])
      return bookmark
    },
    publishExercise: (lessonId: string, source: ExerciseSource) =>
      client.lessonExercise.upsert({
        where: { lessonId },
        create: { lessonId, source },
        update: {},
        select: { source: true },
      }),
    getExercise: (lessonId: string, userId: string) =>
      client.lessonExercise.findUnique({
        where: { lessonId },
        select: {
          source: true,
          results: {
            where: { userId },
            take: 1,
            select: { selected: true, firstCorrectAt: true },
          },
        },
      }),
    async saveExerciseResult(
      lessonId: string,
      userId: string,
      selected: ExerciseChoice,
      correct: boolean,
    ) {
      const now = new Date()
      const save = client.exerciseResult.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: {
          userId,
          lessonId,
          selected,
          answeredAt: now,
          firstCorrectAt: correct ? now : null,
        },
        update: { selected, answeredAt: now },
        select: { selected: true },
      })
      if (!correct) {
        await save
        return
      }
      await client.$transaction([
        save,
        client.exerciseResult.updateMany({
          where: { userId, lessonId, firstCorrectAt: null },
          data: { firstCorrectAt: now, answeredAt: now },
        }),
      ])
    },
    /**
     * Publishes the quiz of a lesson once; `revise` replaces it and keeps
     * the results. Returns the quiz stored, to compare with `source`.
     */
    publishQuiz: (lessonId: string, source: QuizSource, revise = false) =>
      client.lessonQuiz.upsert({
        where: { lessonId },
        create: { lessonId, source },
        update: revise ? { source } : {},
        select: { source: true },
      }),
    getQuiz: (lessonId: string, userId: string) =>
      client.lessonQuiz.findUnique({
        where: { lessonId },
        select: {
          source: true,
          results: {
            where: { userId },
            take: 1,
            select: { lastAnswers: true, passedAt: true },
          },
        },
      }),
    /**
     * Keeps the last attempt; the first one with all three right sets
     * `passedAt`, which later attempts never clear.
     */
    async saveQuizAttempt(
      lessonId: string,
      userId: string,
      { answers }: QuizAnswers,
      passed: boolean,
    ) {
      const now = new Date()
      const save = () =>
        client.quizResult.upsert({
          where: { userId_lessonId: { userId, lessonId } },
          create: {
            userId,
            lessonId,
            lastAnswers: answers,
            answeredAt: now,
            passedAt: passed ? now : null,
          },
          update: { lastAnswers: answers, answeredAt: now },
          select: { passedAt: true },
        })
      // Two first attempts at once both create the row: the second one
      // runs again as an update.
      await retryOnUniqueViolation(async () => {
        if (!passed) return void (await save())
        await client.$transaction([
          save(),
          client.quizResult.updateMany({
            where: { userId, lessonId, passedAt: null },
            data: { passedAt: now },
          }),
        ])
      })
    },
    publish: (source: CourseSource, sourceDigest: string) =>
      client.course.upsert({
        where: { slug: source.slug },
        update: {},
        create: {
          slug: source.slug,
          sourceDigest,
          publishedAt: new Date(),
          ...audienceColumns(source),
          translations: { create: translations(source.translations) },
          modules: { create: source.modules.map(moduleCreate) },
        },
        select: { sourceDigest: true },
      }),
    async reviseLessons(source: CourseSource, previous: CourseSource) {
      if (!isDeepStrictEqual(courseOutline(source), courseOutline(previous)))
        return 'conflict' as const
      const beforeDigest = courseDigest(previous)
      const sourceDigest = courseDigest(source)

      return client.$transaction(async (transaction) => {
        const current = await transaction.course.findUnique({
          where: { slug: source.slug },
          select: {
            id: true,
            sourceDigest: true,
            modules: {
              orderBy: { position: 'asc' },
              select: {
                slug: true,
                lessons: {
                  orderBy: { position: 'asc' },
                  select: {
                    id: true,
                    slug: true,
                    translations: {
                      select: {
                        locale: true,
                        title: true,
                        summary: true,
                        steps: true,
                      },
                    },
                  },
                },
              },
            },
          },
        })
        if (!current) return 'missing' as const
        if (current.sourceDigest === sourceDigest) return 'unchanged' as const
        if (
          current.sourceDigest !== beforeDigest ||
          current.modules.length !== source.modules.length
        )
          return 'conflict' as const

        const changes = []
        for (const [moduleIndex, module] of current.modules.entries()) {
          const oldModule = previous.modules[moduleIndex]
          const newModule = source.modules[moduleIndex]
          if (
            !oldModule ||
            !newModule ||
            module.slug !== newModule.slug ||
            module.lessons.length !== newModule.lessons.length
          )
            return 'conflict' as const
          for (const [lessonIndex, lesson] of module.lessons.entries()) {
            const oldLesson = oldModule.lessons[lessonIndex]
            const newLesson = newModule.lessons[lessonIndex]
            if (!oldLesson || !newLesson || lesson.slug !== newLesson.slug)
              return 'conflict' as const
            for (const locale of locales) {
              const prior = oldLesson.translations[locale]
              const next = newLesson.translations[locale]
              const saved = lesson.translations.find(
                (entry) => entry.locale === locale,
              )
              if (!prior && !next && !saved) continue
              if (
                !prior ||
                !next ||
                !saved ||
                !isDeepStrictEqual(prior, {
                  title: saved.title,
                  summary: saved.summary,
                  steps: saved.steps,
                })
              ) {
                return 'conflict' as const
              }
              if (!isDeepStrictEqual(prior, next)) {
                changes.push({
                  where: { lessonId_locale: { lessonId: lesson.id, locale } },
                  data: { summary: next.summary, steps: next.steps },
                })
              }
            }
          }
        }
        for (const change of changes)
          await transaction.lessonTranslation.update(change)
        await transaction.course.update({
          where: { id: current.id, sourceDigest: beforeDigest },
          data: { sourceDigest, ...audienceColumns(source) },
        })
        return 'revised' as const
      })
    },
    async extend(source: CourseSource) {
      const sourceDigest = courseDigest(source)
      return client.$transaction(async (transaction) => {
        const current = await transaction.course.findUnique({
          where: { slug: source.slug },
          select: {
            id: true,
            sourceDigest: true,
            modules: {
              orderBy: { position: 'asc' },
              select: {
                id: true,
                slug: true,
                _count: { select: { lessons: true } },
              },
            },
          },
        })
        if (!current) return 'missing' as const
        if (current.sourceDigest === sourceDigest) return 'unchanged' as const

        const prefix: CourseSource['modules'] = []
        const update = []
        for (const [index, saved] of current.modules.entries()) {
          const candidate = source.modules[index]
          const lessonCount = saved._count.lessons
          if (
            !candidate ||
            candidate.slug !== saved.slug ||
            candidate.lessons.length < lessonCount
          ) {
            return 'conflict' as const
          }
          prefix.push({
            ...candidate,
            lessons: candidate.lessons.slice(0, lessonCount),
          })
          const additions = candidate.lessons.slice(lessonCount)
          if (additions.length) {
            update.push({
              where: { id: saved.id },
              data: {
                lessons: {
                  create: additions.map((lesson, index) =>
                    lessonCreate(lesson, lessonCount + index),
                  ),
                },
              },
            })
          }
        }
        if (
          courseDigest({ ...source, modules: prefix }) !== current.sourceDigest
        )
          return 'conflict' as const

        const create = source.modules
          .slice(current.modules.length)
          .map((module, index) =>
            moduleCreate(module, current.modules.length + index),
          )
        await transaction.course.update({
          where: { id: current.id, sourceDigest: current.sourceDigest },
          data: { sourceDigest, modules: { update, create } },
        })
        return 'extended' as const
      })
    },
  }
}

export type CurriculumRepository = ReturnType<typeof createCurriculumRepository>
