/**
 * Contract-valid API bodies shared by the curriculum, dashboard and session
 * tests. Every value satisfies the Zod schemas of @promethee/contracts.
 */

export const lessonApi = '/paths/freecad/modules/discovery/lessons/first-sketch'
export const lessonRoute = lessonApi
export const lessonPattern =
  '/paths/:courseSlug/modules/:moduleSlug/lessons/:lessonSlug'

export const freecadSummary = {
  slug: 'freecad',
  title: 'Concevoir avec FreeCAD',
  summary: 'Dessiner des pièces paramétriques.',
  locale: 'fr' as const,
}
export const printingSummary = {
  slug: '3d-printing',
  title: 'Impression 3D',
  summary: 'Préparer et lancer une impression.',
  locale: 'fr' as const,
}
export const electronicsSummary = {
  slug: 'electronics',
  title: 'Electronics basics',
  summary: 'Build a first circuit.',
  locale: 'en' as const,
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
    },
    { title: 'Tracer le rectangle', instruction: 'Dessine un rectangle.' },
    { title: 'Coter', instruction: 'Ajoute les cotes 40 et 25.' },
  ],
}

export const exercise = {
  prompt: 'Quel plan choisir pour la première esquisse ?',
  choices: { a: 'Le plan XY', b: 'Le plan XZ', c: 'Le plan YZ' },
  locale: 'fr' as const,
  result: null,
}

export const completedAt = '2026-12-01T10:00:00.000Z'

export function artifact(
  overrides: Partial<{ id: string; filename: string }> = {},
) {
  return {
    id: '5c8b1d1e-7a43-4c39-9f6c-000000000001',
    filename: 'plaque.stl',
    size: 2048,
    triangles: 12,
    createdAt: '2026-11-30T09:00:00.000Z',
    uploadedBy: 'Louve',
    ...overrides,
  }
}

export function attached(
  overrides: Partial<{ id: string; filename: string }> = {},
) {
  return { ...artifact(overrides), attachedAt: '2026-12-02T09:00:00.000Z' }
}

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
    [`GET ${api}`]: { body },
    [`GET ${api}/exercise`]: { body: null },
    [`GET ${api}/bookmark`]: { body: { step: null } },
    [`GET ${api}/completion`]: { body: { completedAt: null } },
    [`GET ${api}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: { entries: [], hasMore: false } },
  }
}

/** An error body understood by the API client. */
export function apiError(
  code: string,
  status = 500,
  params?: Record<string, string | number | boolean>,
) {
  return { status, body: { error: { code, ...(params && { params }) } } }
}

/** A promise whose resolution is driven by the test. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
