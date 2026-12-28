/**
 * Contract-valid API bodies shared by the curriculum, dashboard and session
 * tests. Every value satisfies the Zod schemas of @promethee/contracts.
 */

import type { ProgressStatus } from '@promethee/api-client'

/** A checked figure, as the API serves it in a step. */
export const figureSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 25"><rect width="40" height="25" fill="none" stroke="#0f172a"/></svg>'

export const lessonApi = '/paths/freecad/modules/discovery/lessons/first-sketch'
export const lessonPattern =
  '/paths/:courseSlug/modules/:moduleSlug/lessons/:lessonSlug'

export const freecadSummary = {
  slug: 'freecad',
  title: 'Concevoir avec FreeCAD',
  summary: 'Dessiner des pièces paramétriques.',
  locale: 'fr' as const,
  audience: { minAge: 10, maxAge: null },
}
export const printingSummary = {
  slug: '3d-printing',
  title: 'Impression 3D',
  summary: 'Préparer et lancer une impression.',
  locale: 'fr' as const,
  audience: { minAge: 12, maxAge: 14 },
}
export const electronicsSummary = {
  slug: 'electronics',
  title: 'Electronics basics',
  summary: 'Build a first circuit.',
  locale: 'en' as const,
  audience: null,
}

export const course = {
  ...freecadSummary,
  modules: [
    {
      slug: 'discovery',
      title: 'Découvrir l’atelier Sketcher',
      locale: 'fr' as const,
      lessons: [
        {
          slug: 'first-sketch',
          title: 'Première esquisse',
          locale: 'fr' as const,
          minutes: 20,
        },
        {
          slug: 'constraints',
          title: 'Contraintes',
          locale: 'fr' as const,
          minutes: 1,
        },
      ],
    },
  ],
}

export const lesson = {
  slug: 'first-sketch',
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  title: 'Première esquisse',
  summary: 'Tracer un rectangle coté.',
  locale: 'fr' as const,
  minutes: 20,
  steps: [
    {
      title: 'Ouvrir Sketcher',
      instruction: 'Lance FreeCAD.\n\nCrée un nouveau document.',
      figure: null,
    },
    {
      title: 'Tracer le rectangle',
      instruction: 'Dessine un rectangle.',
      figure: {
        svg: figureSvg,
        alt: 'Rectangle de 40 sur 25 mm posé sur l’origine.',
      },
    },
    { title: 'Coter', instruction: 'Ajoute les cotes 40 et 25.', figure: null },
  ],
}

export const exercise = {
  prompt: 'Quel plan choisir pour la première esquisse ?',
  choices: { a: 'Le plan XY', b: 'Le plan XZ', c: 'Le plan YZ' },
  locale: 'fr' as const,
  result: null,
}

export const completedAt = '2026-12-01T10:00:00.000Z'

export function historyEntry(
  overrides: Partial<{
    lessonSlug: string
    title: string
    locale: 'fr' | 'en'
    realization: string | null
  }> = {},
) {
  return {
    courseSlug: 'freecad',
    moduleSlug: 'discovery',
    lessonSlug: 'first-sketch',
    title: 'Première esquisse',
    locale: 'fr' as const,
    completedAt,
    realization: null,
    ...overrides,
  }
}

export function rewards(
  badges: {
    id: 'first-lesson' | 'five-lessons' | 'freecad-discovery'
    current: number
    goal: number
    earnedAt: string | null
  }[] = [],
) {
  return { lessons: 1, points: 10, badges }
}

/** Routes answering every request a lesson page makes on first render. */
export function lessonPageRoutes(api = lessonApi, body: unknown = lesson) {
  return {
    [`GET ${api.split('/modules/')[0]}`]: { body: course },
    [`GET ${api}`]: { body },
    [`GET ${api}/exercise`]: { body: null },
    [`GET ${api}/quiz`]: { body: null },
    [`GET ${api}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`GET ${api}/completion`]: { body: { completedAt: null } },
    [`GET ${api}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
  }
}

/** Saved bookmark as the API returns it: the furthest step never goes back. */
export function savedBookmark(body: unknown, furthest = 0) {
  const { step } = body as { step: number }
  return { body: { step, furthestStep: Math.max(step, furthest) } }
}

/** Progress of one course in the shape of `GET /me/progress`. */
export function courseProgress(
  slug: string,
  completedLessons: number,
  totalLessons: number,
  status: ProgressStatus,
  modules: {
    slug: string
    completedLessons: number
    totalLessons: number
    status: ProgressStatus
  }[] = [],
) {
  return {
    slug,
    completedLessons,
    totalLessons,
    status,
    modules,
  }
}

/** Resume answer of `GET /me/resume` for the first FreeCAD sketch. */
export function resumeBody(step: number | null = 2) {
  return {
    resume: {
      step,
      course: { slug: 'freecad', title: 'FreeCAD', locale: 'fr' as const },
      module: {
        slug: 'discovery',
        title: 'Découvrir Sketcher',
        locale: 'fr' as const,
      },
      lesson: {
        slug: 'first-sketch',
        title: 'Première esquisse',
        locale: 'fr' as const,
        minutes: 20,
        stepCount: 4,
      },
    },
  }
}

/** The quiz of a lesson that opens a tool, as `GET …/quiz` reads it. */
export const quiz = {
  locale: 'fr' as const,
  questions: [
    {
      prompt: 'Qui lance l’impression ?',
      choices: { a: 'L’adulte', b: 'L’enfant seul', c: 'Personne' },
    },
    {
      prompt: 'Que fait-on si ça sent le brûlé ?',
      choices: {
        a: 'On attend la fin',
        b: 'On sort et on prévient l’adulte',
        c: 'On ouvre la machine',
      },
    },
    {
      prompt: 'Quelle hauteur de couche ?',
      choices: { a: '0,05 mm', b: '1 mm', c: '0,20 mm' },
    },
  ],
  opensTool: true,
  passed: false,
  attempt: null,
}
