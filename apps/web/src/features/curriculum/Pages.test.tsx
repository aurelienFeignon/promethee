// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogPage, CoursePage, LessonPage } from './Pages'
import {
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import {
  course,
  electronicsSummary,
  freecadSummary,
  lesson,
  lessonApi,
  lessonPageRoutes,
  lessonPattern,
  printingSummary,
} from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CatalogPage', () => {
  it('features the FreeCAD course first and lists the others', async () => {
    const api = mockApi({
      'GET /paths': {
        body: [printingSummary, freecadSummary, electronicsSummary],
      },
    })
    await renderWithProviders(<CatalogPage />)

    expect(screen.getByRole('status').textContent).toBe(
      'Chargement des contenus…',
    )
    const articles = await screen.findAllByRole('article')
    expect(
      articles.map(
        (article) => within(article).getByRole('heading').textContent,
      ),
    ).toEqual(['Concevoir avec FreeCAD', 'Impression 3D', 'Electronics basics'])
    expect(
      within(articles[0]!)
        .getByRole('link', { name: 'Voir le parcours' })
        .getAttribute('href'),
    ).toBe('/paths/freecad')
    // Only the English course warns that it is not in the interface language.
    expect(
      within(articles[2]!)
        .getByRole('heading')
        .closest('[lang]')
        ?.getAttribute('lang'),
    ).toBe('en')
    expect(
      screen.getAllByText('Ce contenu est disponible en français.'),
    ).toHaveLength(1)
    expect(
      (api.fetchMock.mock.calls[0]![1]!.headers as Headers).get(
        'Accept-Language',
      ),
    ).toBe('fr')
  })

  it('features the first course when FreeCAD is not published', async () => {
    mockApi({ 'GET /paths': { body: [printingSummary] } })
    await renderWithProviders(<CatalogPage />)
    const [article] = await screen.findAllByRole('article')
    expect(within(article!).getByRole('heading').textContent).toBe(
      'Impression 3D',
    )
    expect(screen.getAllByRole('article')).toHaveLength(1)
  })

  it('says when nothing is published yet', async () => {
    mockApi({ 'GET /paths': { body: [] } })
    await renderWithProviders(<CatalogPage />)
    expect(
      await screen.findByText('Aucun parcours publié pour le moment.'),
    ).toBeTruthy()
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('reports a failure and loads the catalog on retry', async () => {
    let attempts = 0
    mockApi({
      'GET /paths': () =>
        ++attempts === 1
          ? apiError('DATABASE_UNAVAILABLE', 503)
          : { body: [freecadSummary] },
    })
    await renderWithProviders(<CatalogPage />)
    expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(
      await screen.findByRole('heading', { name: 'Concevoir avec FreeCAD' }),
    ).toBeTruthy()
    expect(screen.queryByText('La base est indisponible.')).toBeNull()
  })

  it('requests and renders the catalog in English', async () => {
    const api = mockApi({ 'GET /paths': { body: [electronicsSummary] } })
    await renderWithProviders(<CatalogPage />, { language: 'en' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Learning paths' }),
    ).toBeTruthy()
    expect(
      await screen.findByRole('link', { name: 'View learning path' }),
    ).toBeTruthy()
    expect(
      screen.queryByText('This content is available in French.'),
    ).toBeNull()
    expect(
      (api.fetchMock.mock.calls[0]![1]!.headers as Headers).get(
        'Accept-Language',
      ),
    ).toBe('en')
  })
})

describe('CatalogPage audience', () => {
  const catalog = {
    'GET /paths': {
      body: [printingSummary, freecadSummary, electronicsSummary],
    },
  }
  const articleOf = async (name: string) =>
    (await screen.findByRole('heading', { name })).closest('article')!

  it('marks only the courses whose audience contains the learner age', async () => {
    mockApi(catalog)
    await renderWithProviders(<CatalogPage learnerAge={learner.age} />)

    const freecad = await articleOf('Concevoir avec FreeCAD')
    expect(within(freecad).getByText('Dès 10 ans')).toBeTruthy()
    expect(within(freecad).getByText('Adapté à ton âge')).toBeTruthy()
    const printing = await articleOf('Impression 3D')
    expect(within(printing).getByText('12–14 ans')).toBeTruthy()
    expect(within(printing).queryByText('Adapté à ton âge')).toBeNull()
    // A course without audience shows neither the range nor the marker.
    const electronics = await articleOf('Electronics basics')
    expect(within(electronics).queryByText(/ans$/)).toBeNull()
    expect(screen.getAllByText('Adapté à ton âge')).toHaveLength(1)
    // Every course stays listed: the marker never filters the catalog.
    expect(screen.getAllByRole('article')).toHaveLength(3)
  })

  it('shows the audiences without marker when the age is unknown', async () => {
    mockApi(catalog)
    await renderWithProviders(<CatalogPage learnerAge={null} />)
    expect(await screen.findByText('Dès 10 ans')).toBeTruthy()
    expect(screen.getByText('12–14 ans')).toBeTruthy()
    expect(screen.queryByText('Adapté à ton âge')).toBeNull()
  })

  it('does not mark a course when the learner is older than its audience', async () => {
    mockApi(catalog)
    await renderWithProviders(<CatalogPage learnerAge={15} />)
    expect(await screen.findByText('12–14 ans')).toBeTruthy()
    const freecad = await articleOf('Concevoir avec FreeCAD')
    expect(within(freecad).getByText('Adapté à ton âge')).toBeTruthy()
    expect(screen.getAllByText('Adapté à ton âge')).toHaveLength(1)
  })

  it('labels the audiences in English', async () => {
    mockApi(catalog)
    await renderWithProviders(<CatalogPage learnerAge={12} />, {
      language: 'en',
    })
    expect(await screen.findByText('Ages 10 and up')).toBeTruthy()
    expect(screen.getByText('Ages 12–14')).toBeTruthy()
    expect(screen.getAllByText('Suited to your age')).toHaveLength(2)
  })
})

describe('CoursePage', () => {
  const renderCourse = (route = '/paths/freecad', language?: 'en') =>
    renderWithProviders(<CoursePage />, {
      route,
      path: '/paths/:courseSlug',
      language,
    })

  it('shows the course audience without the catalog marker', async () => {
    mockApi({
      'GET /paths/freecad': { body: course },
      'GET /paths/woodwork': {
        body: {
          ...course,
          slug: 'woodwork',
          title: 'Menuiserie',
          audience: { minAge: 9, maxAge: 9 },
        },
      },
    })
    await renderCourse()
    expect(await screen.findByText('Dès 10 ans')).toBeTruthy()
    expect(screen.queryByText('Adapté à ton âge')).toBeNull()
    cleanup()
    await renderCourse('/paths/woodwork', 'en')
    expect(await screen.findByText('Age 9')).toBeTruthy()
  })

  it('lists modules and links each lesson with its duration', async () => {
    mockApi({ 'GET /paths/freecad': { body: course } })
    const { container } = await renderCourse()

    expect(
      screen
        .getByRole('link', { name: 'Tous les parcours' })
        .getAttribute('href'),
    ).toBe('/paths')
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Concevoir avec FreeCAD',
      }),
    ).toBeTruthy()
    const module = screen.getByRole('region', {
      name: 'Découvrir l’atelier Sketcher',
    })
    const first = within(module).getByRole('link', {
      name: /Première esquisse/,
    })
    expect(first.getAttribute('href')).toBe(lessonApi)
    expect(first.textContent).toContain('20 minutes')
    expect(
      within(module).getByRole('link', { name: /Contraintes/ }).textContent,
    ).toContain('1 minute')
    expect(container.querySelector('img')).not.toBeNull()
    expect(
      screen.queryByText('Ce contenu est disponible en français.'),
    ).toBeNull()
  })

  it('renders a course without illustration', async () => {
    mockApi({
      'GET /paths/woodwork': {
        body: { ...course, slug: 'woodwork', title: 'Menuiserie' },
      },
    })
    const { container } = await renderCourse('/paths/woodwork')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Menuiserie' }),
    ).toBeTruthy()
    expect(container.querySelector('img')).toBeNull()
  })

  it.each([
    ['the course', { ...course, locale: 'fr' as const }],
    [
      'a module',
      {
        ...course,
        locale: 'en' as const,
        modules: [
          { ...course.modules[0]!, locale: 'fr' as const, lessons: [] },
        ],
      },
    ],
    [
      'a lesson',
      {
        ...course,
        locale: 'en' as const,
        modules: [
          {
            ...course.modules[0]!,
            locale: 'en' as const,
            lessons: [{ ...course.modules[0]!.lessons[0]! }],
          },
        ],
      },
    ],
  ])(
    'tells English readers when %s falls back to French',
    async (_part, body) => {
      mockApi({ 'GET /paths/freecad': { body } })
      await renderCourse('/paths/freecad', 'en')
      expect(
        await screen.findByText('This content is available in French.'),
      ).toBeTruthy()
    },
  )

  it('does not warn when everything is translated', async () => {
    const english = {
      ...course,
      locale: 'en' as const,
      modules: [
        {
          ...course.modules[0]!,
          locale: 'en' as const,
          lessons: [
            { ...course.modules[0]!.lessons[0]!, locale: 'en' as const },
          ],
        },
      ],
    }
    mockApi({ 'GET /paths/freecad': { body: english } })
    await renderCourse('/paths/freecad', 'en')
    await screen.findByRole('heading', { level: 2 })
    expect(
      screen.queryByText('This content is available in French.'),
    ).toBeNull()
  })

  it('reports a missing course and retries', async () => {
    let attempts = 0
    mockApi({
      'GET /paths/freecad': () =>
        ++attempts === 1 ? apiError('NOT_FOUND', 404) : { body: course },
    })
    await renderCourse()
    expect(
      await screen.findByText('La ressource est introuvable.'),
    ).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(
      await screen.findByRole('heading', { name: 'Concevoir avec FreeCAD' }),
    ).toBeTruthy()
  })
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
        .closest('header')
        ?.getAttribute('lang'),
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
