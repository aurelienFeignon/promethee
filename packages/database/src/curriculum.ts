import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { courseFigureFiles } from '@promethee/contracts'
import type {
  CourseSource,
  ExerciseChoice,
  ExerciseSource,
  PracticalStage,
  QuizAnswers,
  QuizSource,
} from '@promethee/contracts'
import type { LessonFigure, PrismaClient } from '../generated/prisma/client.js'
import { artifactMetadata } from './artifacts.js'
import { retryOnUniqueViolation } from './unique.js'

const realizationFields = {
  attachedAt: true,
  artifact: { select: artifactMetadata },
} as const

function translations<T extends object>({ fr, en }: { fr: T; en?: T }) {
  return [{ locale: 'fr', ...fr }, ...(en ? [{ locale: 'en', ...en }] : [])]
}

/** The SVG of each figure file of a course, by its name in the source. */
export type CourseFigures = Readonly<Record<string, string>>

type LessonSource = CourseSource['modules'][number]['lessons'][number]
type LessonText = LessonSource['translations']['fr']

/**
 * Digest of what a publication stores. A course without figures keeps the
 * digest of its JSON alone, so the courses published before the figures
 * are unchanged; otherwise the SVG of each figure joins it.
 */
export function courseDigest(
  source: CourseSource,
  figures: CourseFigures = {},
) {
  const files = courseFigureFiles(source).sort()
  const input = files.length
    ? [source, files.map((file) => [file, figures[file] ?? null])]
    : source
  return createHash('sha256').update(JSON.stringify(input)).digest('hex')
}

function figureSvg(figures: CourseFigures, file: string) {
  const svg = figures[file]
  if (svg === undefined) throw new Error(`Figure "${file}" was not read`)
  return svg
}

/** Texts of the steps as stored: their figures are rows of their own. */
const stepTexts = (text: LessonText) =>
  text.steps.map(({ title, instruction }) => ({ title, instruction }))

function figureRows(text: LessonText, figures: CourseFigures) {
  return text.steps.flatMap(({ figure }, index) =>
    figure
      ? [{ step: index + 1, ...figure, svg: figureSvg(figures, figure.file) }]
      : [],
  )
}

function lessonTranslations(lesson: LessonSource, figures: CourseFigures) {
  return translations(lesson.translations).map((text) => ({
    locale: text.locale,
    title: text.title,
    summary: text.summary,
    steps: stepTexts(text),
    figures: { create: figureRows(text, figures) },
  }))
}

function lessonCreate(
  lesson: LessonSource,
  position: number,
  figures: CourseFigures,
) {
  return {
    slug: lesson.slug,
    minutes: lesson.minutes,
    position,
    translations: { create: lessonTranslations(lesson, figures) },
  }
}

function moduleCreate(
  module: CourseSource['modules'][number],
  position: number,
  figures: CourseFigures,
) {
  return {
    slug: module.slug,
    position,
    translations: { create: translations(module.translations) },
    lessons: {
      create: module.lessons.map((lesson, index) =>
        lessonCreate(lesson, index, figures),
      ),
    },
  }
}

type StoredFigure = Pick<LessonFigure, 'step' | 'file' | 'alt' | 'svg'>

/** The figures of a lesson text by the 1-based step they illustrate. */
export function figuresByStep<T extends { step: number }>(figures: T[]) {
  return new Map(figures.map((figure) => [figure.step, figure]))
}

function publishedLessonWhere(
  courseSlug: string,
  moduleSlug: string,
  slug: string,
  now: Date,
) {
  return {
    slug,
    module: {
      slug: moduleSlug,
      course: { slug: courseSlug, publishedAt: { lte: now } },
    },
  }
}

/**
 * A lesson text with the SVG of its figures, to compare a source with what
 * the database keeps.
 */
function resolvedText(text: LessonText, figures: CourseFigures) {
  return {
    title: text.title,
    summary: text.summary,
    steps: text.steps.map(({ figure, ...step }) => ({
      ...step,
      ...(figure && {
        figure: { ...figure, svg: figures[figure.file] },
      }),
    })),
  }
}

function storedText(saved: {
  title: string
  summary: string
  steps: unknown
  figures: StoredFigure[]
}) {
  const byStep = figuresByStep(saved.figures)
  return {
    title: saved.title,
    summary: saved.summary,
    steps: (saved.steps as object[]).map((step, index) => {
      const figure = byStep.get(index + 1)
      return {
        ...step,
        ...(figure && {
          figure: { file: figure.file, alt: figure.alt, svg: figure.svg },
        }),
      }
    }),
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
        where: publishedLessonWhere(courseSlug, moduleSlug, slug, now),
        include: { translations: true },
      }),
    /**
     * A published lesson to be read in `language`: its text there and in
     * French, its fallback, each with the figures of its steps.
     */
    getLessonReading: (
      courseSlug: string,
      moduleSlug: string,
      slug: string,
      language: string,
      now: Date,
    ) =>
      client.lesson.findFirst({
        where: publishedLessonWhere(courseSlug, moduleSlug, slug, now),
        include: {
          translations: {
            where: { locale: { in: [language, 'fr'] } },
            include: {
              figures: { select: { step: true, alt: true, svg: true } },
            },
          },
        },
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
    /** Throws, writing nothing, when a figure of `source` was not read. */
    publish: async (
      source: CourseSource,
      sourceDigest: string,
      figures: CourseFigures = {},
    ) =>
      client.course.upsert({
        where: { slug: source.slug },
        update: {},
        create: {
          slug: source.slug,
          sourceDigest,
          publishedAt: new Date(),
          ...audienceColumns(source),
          translations: { create: translations(source.translations) },
          modules: {
            create: source.modules.map((module, index) =>
              moduleCreate(module, index, figures),
            ),
          },
        },
        select: { sourceDigest: true },
      }),
    /**
     * Revises the texts and figures of a published course from `previous`,
     * the source of its last publication. The figures of `previous` are
     * those the database keeps: its JSON is enough, without its SVG files.
     */
    async reviseLessons(
      source: CourseSource,
      previous: CourseSource,
      figures: CourseFigures = {},
    ) {
      if (!isDeepStrictEqual(courseOutline(source), courseOutline(previous)))
        return 'conflict' as const
      const sourceDigest = courseDigest(source, figures)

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
                        figures: {
                          select: {
                            step: true,
                            file: true,
                            alt: true,
                            svg: true,
                          },
                        },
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
        const published: Record<string, string> = {}
        for (const { lessons } of current.modules)
          for (const { translations } of lessons)
            for (const { figures: stored } of translations)
              for (const { file, svg } of stored) published[file] = svg
        if (
          current.sourceDigest !== courseDigest(previous, published) ||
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
              if (!prior || !next || !saved) return 'conflict' as const
              const before = resolvedText(prior, published)
              if (!isDeepStrictEqual(before, storedText(saved)))
                return 'conflict' as const
              if (!isDeepStrictEqual(before, resolvedText(next, figures))) {
                changes.push({
                  where: { lessonId_locale: { lessonId: lesson.id, locale } },
                  data: {
                    summary: next.summary,
                    steps: stepTexts(next),
                    figures: {
                      deleteMany: {},
                      create: figureRows(next, figures),
                    },
                  },
                })
              }
            }
          }
        }
        for (const change of changes)
          await transaction.lessonTranslation.update(change)
        await transaction.course.update({
          where: { id: current.id, sourceDigest: current.sourceDigest },
          data: { sourceDigest, ...audienceColumns(source) },
        })
        return 'revised' as const
      })
    },
    async extend(source: CourseSource, figures: CourseFigures = {}) {
      const sourceDigest = courseDigest(source, figures)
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
                    lessonCreate(lesson, lessonCount + index, figures),
                  ),
                },
              },
            })
          }
        }
        if (
          courseDigest({ ...source, modules: prefix }, figures) !==
          current.sourceDigest
        )
          return 'conflict' as const

        const create = source.modules
          .slice(current.modules.length)
          .map((module, index) =>
            moduleCreate(module, current.modules.length + index, figures),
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
