// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CatalogPage, CoursePage } from './Pages'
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
  lessonApi,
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
