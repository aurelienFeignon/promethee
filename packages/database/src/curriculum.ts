import type {
  CourseSource,
  ExerciseChoice,
  ExerciseSource,
  PracticalStage,
} from '@promethee/contracts'
import type { PrismaClient } from '../generated/prisma/client.js'

function translations<T extends object>({ fr, en }: { fr: T; en?: T }) {
  return [{ locale: 'fr', ...fr }, ...(en ? [{ locale: 'en', ...en }] : [])]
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
    listPracticalCandidates: (lessonId: string) =>
      client.user.findMany({
        where: {
          role: 'LEARNER',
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
            role: 'LEARNER',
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
        select: { step: true },
      }),
    saveBookmark: (userId: string, lessonId: string, step: number) =>
      client.lessonBookmark.upsert({
        where: { userId_lessonId: { userId, lessonId } },
        create: { userId, lessonId, step },
        update: { step },
        select: { step: true },
      }),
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
    publish: (source: CourseSource, sourceDigest: string) =>
      client.course.upsert({
        where: { slug: source.slug },
        update: {},
        create: {
          slug: source.slug,
          sourceDigest,
          publishedAt: new Date(),
          translations: { create: translations(source.translations) },
          modules: {
            create: source.modules.map((module, index) => ({
              slug: module.slug,
              position: index,
              translations: { create: translations(module.translations) },
              lessons: {
                create: module.lessons.map((lesson, index) => ({
                  slug: lesson.slug,
                  minutes: lesson.minutes,
                  position: index,
                  translations: { create: translations(lesson.translations) },
                })),
              },
            })),
          },
        },
        select: { sourceDigest: true },
      }),
  }
}

export type CurriculumRepository = ReturnType<typeof createCurriculumRepository>
