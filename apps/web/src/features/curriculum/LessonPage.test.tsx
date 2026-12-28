// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { LessonPage } from './LessonPage'
import { LessonPlayerPage } from './player/LessonPlayerPage'
import {
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import {
  lesson,
  lessonApi,
  lessonPageRoutes,
  lessonPattern,
  savedBookmark,
} from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('LessonPage', () => {
  const renderLesson = (route = lessonApi, language?: 'en') =>
    renderWithProviders(<LessonPage userId={learner.id} />, {
      route,
      path: lessonPattern,
      language,
    })

  it('guides a FreeCAD beginner through the first sketch', async () => {
    mockApi(lessonPageRoutes())
    await renderLesson()

    expect(screen.getAllByRole('status')[0]!.textContent).toBe(
      'Chargement des contenus…',
    )
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Première esquisse',
      }),
    ).toBeTruthy()
    // The breadcrumb places the lesson once the course is loaded.
    const breadcrumb = screen.getByRole('navigation', { name: 'Fil d’Ariane' })
    expect(
      (
        await within(breadcrumb).findByRole('link', {
          name: 'Concevoir avec FreeCAD',
        })
      ).getAttribute('href'),
    ).toBe('/paths/freecad')
    expect(
      within(breadcrumb).getByText('Découvrir l’atelier Sketcher'),
    ).toBeTruthy()
    expect(
      within(breadcrumb)
        .getByText('Leçon 1 sur 2')
        .getAttribute('aria-current'),
    ).toBe('page')
    expect(screen.getByText('20 minutes')).toBeTruthy()
    expect(screen.getByText('3 étapes')).toBeTruthy()
    const neighbours = screen.getByRole('navigation', {
      name: 'Leçons du parcours',
    })
    expect(
      within(neighbours)
        .getByRole('link', { name: /Leçon suivante\s*Contraintes/ })
        .getAttribute('href'),
    ).toBe('/paths/freecad/modules/discovery/lessons/constraints')
    expect(
      within(neighbours).queryByRole('link', { name: /Leçon précédente/ }),
    ).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Première fois dans FreeCAD ?' }),
    ).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Schéma coté' })).toBeTruthy()
    expect(screen.getByText('Je suis bloqué dans FreeCAD')).toBeTruthy()
    expect(screen.queryByText('Plaque d’exercice')).toBeNull()

    const steps = screen.getByRole('region', { name: 'Étapes de la leçon' })
    const items = within(steps).getAllByRole('listitem')
    expect(items.map((item) => item.id)).toEqual([
      'lesson-step-1',
      'lesson-step-2',
      'lesson-step-3',
    ])
    expect(within(steps).queryByText('Ton repère')).toBeNull()
    expect(within(steps).queryByText('Étape faite')).toBeNull()
    expect(
      screen
        .getByRole('link', { name: 'Commencer la leçon' })
        .getAttribute('href'),
    ).toBe(`${lessonApi}/play`)
    // Only the step with a figure shows it, under its text.
    expect(within(items[0]!).queryByRole('img')).toBeNull()
    expect(
      within(items[1]!).getByRole('img', {
        name: 'Rectangle de 40 sur 25 mm posé sur l’origine.',
      }),
    ).toBeTruthy()
    // Blank lines split an instruction into paragraphs.
    expect(within(items[0]!).getByText('Lance FreeCAD.')).toBeTruthy()
    expect(
      within(items[0]!).getByText('Crée un nouveau document.'),
    ).toBeTruthy()

    // Side panels load their own state.
    expect(
      await screen.findByRole('button', {
        name: 'Marquer la leçon comme terminée',
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('region', { name: 'Repère de lecture' }),
    ).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Ma réalisation' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Exercice' })).toBeNull()
    expect(
      screen.queryByText('Ce contenu est disponible en français.'),
    ).toBeNull()
  })

  it('marks the bookmarked step and links back to the previous lesson', async () => {
    const api = '/paths/freecad/modules/discovery/lessons/constraints'
    mockApi({
      ...lessonPageRoutes(api, {
        ...lesson,
        slug: 'constraints',
        title: 'Contraintes',
      }),
      // The learner went back to step 2 after reaching step 3.
      [`GET ${api}/bookmark`]: { body: { step: 2, furthestStep: 3 } },
    })
    await renderLesson(api)
    const steps = await screen.findByRole('region', {
      name: 'Étapes de la leçon',
    })
    expect(await within(steps).findByText('Repère 2 / 3')).toBeTruthy()
    const marked = within(steps).getByText('Ton repère').closest('li')
    expect(marked?.id).toBe('lesson-step-2')
    expect(within(steps).getByText('2 / 3 faites')).toBeTruthy()
    expect(
      within(steps)
        .getAllByText('Étape faite')
        .map((label) => label.closest('li')?.id),
    ).toEqual(['lesson-step-1', 'lesson-step-2'])
    expect(
      screen
        .getByRole('link', { name: 'Continuer la leçon · étape 2 sur 3' })
        .getAttribute('href'),
    ).toBe(`${api}/play`)
    const neighbours = await screen.findByRole('navigation', {
      name: 'Leçons du parcours',
    })
    expect(
      within(neighbours)
        .getByRole('link', { name: /Leçon précédente\s*Première esquisse/ })
        .getAttribute('href'),
    ).toBe(lessonApi)
    expect(
      within(neighbours).queryByRole('link', { name: /Leçon suivante/ }),
    ).toBeNull()
  })

  it('checks every step once the lesson is finished', async () => {
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 1, furthestStep: 1 } },
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    await renderLesson()
    const steps = await screen.findByRole('region', {
      name: 'Étapes de la leçon',
    })
    expect(await within(steps).findByText('3 / 3 faites')).toBeTruthy()
    expect(within(steps).getAllByText('Étape faite')).toHaveLength(3)
  })

  it('reviews a completed lesson from its first step', async () => {
    const api = mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 3, furthestStep: 3 } },
      [`POST ${lessonApi}/bookmark`]: ({ body }) => savedBookmark(body, 3),
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    await renderWithProviders(
      <Routes>
        <Route
          path={lessonPattern}
          element={<LessonPage userId={learner.id} />}
        />
        <Route
          path={`${lessonPattern}/play`}
          element={<LessonPlayerPage userId={learner.id} />}
        />
      </Routes>,
      { route: lessonApi },
    )
    const review = await screen.findByRole('link', { name: 'Revoir la leçon' })
    expect(review.getAttribute('href')).toBe(`${lessonApi}/play`)
    expect(
      screen.queryByRole('link', { name: /Continuer la leçon/ }),
    ).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Revoir depuis le début' }),
    ).toBeNull()

    await userEvent.click(review)
    // The bookmark sits on the last step, the review starts at the first.
    const first = await screen.findByRole('heading', {
      level: 2,
      name: 'Ouvrir Sketcher',
    })
    await vi.waitFor(() => expect(document.activeElement).toBe(first))
    expect(screen.getByText('Étape 1 sur 3')).toBeTruthy()
    await vi.waitFor(
      () =>
        expect(
          api.calls
            .filter(({ method }) => method === 'POST')
            .map(({ body }) => body),
        ).toEqual([{ step: 1 }]),
      { timeout: 2000 },
    )
  })

  it('resumes a review left midway and offers to start over', async () => {
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 2, furthestStep: 3 } },
      [`POST ${lessonApi}/bookmark`]: ({ body }) => savedBookmark(body, 3),
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    const routes = (
      <Routes>
        <Route
          path={lessonPattern}
          element={<LessonPage userId={learner.id} />}
        />
        <Route
          path={`${lessonPattern}/play`}
          element={<LessonPlayerPage userId={learner.id} />}
        />
      </Routes>
    )
    await renderWithProviders(routes, { route: lessonApi })
    const resume = await screen.findByRole('link', {
      name: 'Continuer la leçon · étape 2 sur 3',
    })
    expect(resume.getAttribute('href')).toBe(`${lessonApi}/play`)
    expect(screen.queryByRole('link', { name: 'Revoir la leçon' })).toBeNull()
    await userEvent.click(resume)
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Tracer le rectangle',
      }),
    ).toBeTruthy()
    cleanup()

    await renderWithProviders(routes, { route: lessonApi })
    await userEvent.click(
      await screen.findByRole('link', { name: 'Revoir depuis le début' }),
    )
    expect(
      await screen.findByRole('heading', {
        level: 2,
        name: 'Ouvrir Sketcher',
      }),
    ).toBeTruthy()
  })

  it('offers only a review once the bookmark is back at the first step', async () => {
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 1, furthestStep: 3 } },
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    await renderLesson()
    expect(
      await screen.findByRole('link', { name: 'Revoir la leçon' }),
    ).toBeTruthy()
    expect(
      screen.queryByRole('link', { name: /Continuer la leçon/ }),
    ).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Revoir depuis le début' }),
    ).toBeNull()
  })

  it('resumes a review left midway in English', async () => {
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 2, furthestStep: 3 } },
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    await renderLesson(lessonApi, 'en')
    expect(
      await screen.findByRole('link', {
        name: 'Continue the lesson · step 2 of 3',
      }),
    ).toBeTruthy()
    expect(
      screen.getByRole('link', { name: 'Review from the start' }),
    ).toBeTruthy()
  })

  it('reviews a completed lesson in English', async () => {
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}/completion`]: {
        body: { completedAt: '2026-12-01T10:00:00.000Z' },
      },
    })
    await renderLesson(lessonApi, 'en')
    expect(
      await screen.findByRole('link', { name: 'Review the lesson' }),
    ).toBeTruthy()
  })

  it('keeps the lesson usable when its course cannot be loaded', async () => {
    mockApi({
      ...lessonPageRoutes(),
      'GET /paths/freecad': apiError('NOT_FOUND', 404),
      [`GET ${lessonApi}/bookmark`]: { body: { step: 9, furthestStep: 9 } },
    })
    await renderLesson()
    await screen.findByRole('heading', { level: 1, name: 'Première esquisse' })
    expect(
      screen
        .getByRole('link', { name: 'Retour au parcours' })
        .getAttribute('href'),
    ).toBe('/paths/freecad')
    expect(screen.queryByText(/Leçon 1 sur/)).toBeNull()
    expect(
      screen.queryByRole('navigation', { name: 'Leçons du parcours' }),
    ).toBeNull()
    // A bookmark beyond the published steps is ignored.
    await screen.findByRole('region', { name: 'Repère de lecture' })
    expect(screen.queryByText('Ton repère')).toBeNull()
  })

  it('offers the practice plate in the 3D printing course', async () => {
    const api = '/paths/3d-printing/modules/basics/lessons/slicing'
    mockApi(
      lessonPageRoutes(api, {
        ...lesson,
        courseSlug: '3d-printing',
        moduleSlug: 'basics',
        slug: 'slicing',
        title: 'Trancher',
      }),
    )
    await renderLesson(api)
    const plate = await screen.findByRole('region', {
      name: 'Plaque d’exercice',
    })
    const download = within(plate).getByRole('link', {
      name: 'Télécharger la plaque STL',
    })
    expect(download.getAttribute('download')).toBe('plaque-40x25x5.stl')
    expect(download.getAttribute('href')).toMatch(/plate-40x25x5\.stl/)
    expect(
      screen.queryByRole('region', { name: 'Première fois dans FreeCAD ?' }),
    ).toBeNull()
    expect(screen.queryByRole('region', { name: 'Schéma coté' })).toBeNull()
  })

  it('tells English readers the lesson is only in French', async () => {
    mockApi(lessonPageRoutes())
    await renderLesson(lessonApi, 'en')
    expect(
      await screen.findByText('This content is available in French.'),
    ).toBeTruthy()
    expect(
      screen
        .getByRole('heading', { level: 1, name: 'Première esquisse' })
        .getAttribute('lang'),
    ).toBe('fr')
  })

  it('reports a failure and loads the lesson on retry', async () => {
    let attempts = 0
    mockApi({
      ...lessonPageRoutes(),
      [`GET ${lessonApi}`]: () =>
        ++attempts === 1 ? { status: 500, body: 'oops' } : { body: lesson },
    })
    await renderLesson()
    expect(
      await screen.findByText('La réponse de l’API est inattendue.'),
    ).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Première esquisse',
      }),
    ).toBeTruthy()
  })
})
