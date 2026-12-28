// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Route, Routes } from 'react-router-dom'
import { LessonPlayerPage } from './LessonPlayerPage'
import { bookmarkKey, ReadingBookmark, useBookmark } from '../ReadingBookmark'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../../test/render'
import {
  completedAt,
  course,
  exercise,
  lesson,
  lessonApi,
  lessonPattern,
  rewards,
  savedBookmark,
} from '../../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const results = {
  a: { selected: 'a', correct: true, explanation: 'XY est le plan de base.' },
  b: { selected: 'b', correct: false, explanation: 'XZ est vertical.' },
} as const

/** API of a lesson played by the learner; `step` is the saved bookmark. */
function playerApi(step: number | null = null, overrides = {}) {
  return mockApi({
    'GET /paths/freecad': { body: course },
    [`GET ${lessonApi}`]: { body: lesson },
    [`GET ${lessonApi}/bookmark`]: { body: { step, furthestStep: step } },
    [`POST ${lessonApi}/bookmark`]: ({ body }) => savedBookmark(body, 3),
    [`GET ${lessonApi}/exercise`]: { body: exercise },
    [`POST ${lessonApi}/exercise`]: ({ body }) => ({
      body: results[(body as { selected: 'a' | 'b' }).selected],
    }),
    [`GET ${lessonApi}/completion`]: { body: { completedAt: null } },
    [`POST ${lessonApi}/completion`]: { body: { completedAt } },
    'GET /me/rewards': {
      body: rewards([
        { id: 'first-lesson', current: 1, goal: 1, earnedAt: completedAt },
      ]),
    },
    ...overrides,
  })
}

const renderPlayer = (language: 'fr' | 'en' = 'fr') =>
  renderWithProviders(<LessonPlayerPage userId={learner.id} />, {
    route: `${lessonApi}/play`,
    path: `${lessonPattern}/play`,
    language,
  })

const bookmarkWrites = (api: ReturnType<typeof playerApi>) =>
  api.calls
    .filter(
      ({ method, path }) => method === 'POST' && path.endsWith('/bookmark'),
    )
    .map(({ body }) => body)

/** Waits for the heading of the new screen to receive the focus. */
async function expectFocusOn(name: string) {
  const heading = await screen.findByRole('heading', { level: 2, name })
  await vi.waitFor(() => expect(document.activeElement).toBe(heading))
}

const progress = () => screen.getByRole('progressbar')
const continueButton = () => screen.getByRole('button', { name: 'Continuer' })

it('resumes at the bookmark and moves between steps with the keyboard', async () => {
  playerApi(2)
  await renderPlayer()

  expect(
    await screen.findByRole('heading', { level: 1, name: 'Première esquisse' }),
  ).toBeTruthy()
  await expectFocusOn('Tracer le rectangle')
  expect(screen.getByText('Dessine un rectangle.')).toBeTruthy()
  expect(progress().getAttribute('aria-valuenow')).toBe('67')
  expect(
    screen.getByRole('progressbar', { name: 'Étape 2 sur 3' }),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Voir la leçon complète' })
      .getAttribute('href'),
  ).toBe(lessonApi)

  // The figure of the step follows its text.
  expect(
    screen.getByRole('img', {
      name: 'Rectangle de 40 sur 25 mm posé sur l’origine.',
    }),
  ).toBeTruthy()

  // From the focused heading: the figure's button, Retour, then Continuer.
  await userEvent.tab()
  expect(document.activeElement?.textContent).toBe('Agrandir le schéma')
  await userEvent.tab()
  expect(document.activeElement?.textContent).toBe('Retour')
  await userEvent.tab()
  expect(document.activeElement).toBe(continueButton())
  await userEvent.keyboard('{Enter}')
  await expectFocusOn('Coter')
  expect(progress().getAttribute('aria-valuenow')).toBe('100')
  expect(screen.getByText('Étape 3 sur 3')).toBeTruthy()
  expect(screen.queryByRole('img')).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  await expectFocusOn('Ouvrir Sketcher')
  // The first step has nowhere to go back to.
  expect(screen.queryByRole('button', { name: 'Retour' })).toBeNull()
  expect(screen.getByText('Lance FreeCAD.')).toBeTruthy()
  expect(screen.getByText('Crée un nouveau document.')).toBeTruthy()
})

it('saves the step reached once the learner pauses, in one write', async () => {
  const api = playerApi()
  const { client } = await renderPlayer()
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')

  await vi.waitFor(() => expect(bookmarkWrites(api)).toEqual([{ step: 3 }]), {
    timeout: 2000,
  })
  // The full lesson page reads the saved position from the same cache.
  await vi.waitFor(() =>
    expect(
      client.getQueryData([
        'lesson-bookmark',
        learner.id,
        'freecad',
        'discovery',
        'first-sketch',
      ]),
    ).toEqual({ step: 3, furthestStep: 3 }),
  )
})

it('does not rewrite the bookmark it resumed from', async () => {
  const api = playerApi(2)
  await renderPlayer()
  await expectFocusOn('Tracer le rectangle')
  await userEvent.click(continueButton())
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  await expectFocusOn('Tracer le rectangle')
  await new Promise((resolve) => setTimeout(resolve, 800))
  expect(bookmarkWrites(api)).toEqual([])
})

it('writes the pending step at once when leaving the player', async () => {
  const api = playerApi()
  await renderPlayer()
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await userEvent.click(
    screen.getByRole('link', { name: 'Voir la leçon complète' }),
  )
  expect(
    screen.queryByRole('heading', { name: 'Tracer le rectangle' }),
  ).toBeNull()
  expect(bookmarkWrites(api)).toEqual([{ step: 2 }])
})

const lessonRef = {
  userId: learner.id,
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
}
const pause = () => new Promise((resolve) => setTimeout(resolve, 800))

it('waits for a write in flight and then sends only the latest step', async () => {
  const first = deferred<ReturnType<typeof savedBookmark>>()
  let writes = 0
  const api = playerApi(null, {
    [`POST ${lessonApi}/bookmark`]: ({ body }: { body: unknown }) =>
      ++writes === 1 ? first.promise : savedBookmark(body, 2),
  })
  const { client } = await renderPlayer()
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await vi.waitFor(() => expect(bookmarkWrites(api)).toEqual([{ step: 2 }]), {
    timeout: 2000,
  })
  // Three positions, each held long enough to be written.
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  await pause()
  await userEvent.click(screen.getByRole('button', { name: 'Retour' }))
  await expectFocusOn('Tracer le rectangle')
  await pause()
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  await pause()
  expect(bookmarkWrites(api)).toEqual([{ step: 2 }])

  first.resolve(savedBookmark({ step: 2 }))
  await vi.waitFor(() =>
    expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 3 }]),
  )
  await vi.waitFor(() =>
    expect(client.getQueryData(bookmarkKey(lessonRef))).toEqual({
      step: 3,
      furthestStep: 3,
    }),
  )
  await pause()
  expect(bookmarkWrites(api)).toHaveLength(2)
})

it('keeps the step written on leaving over an older read of the lesson page', async () => {
  const write = deferred<ReturnType<typeof savedBookmark>>()
  const read = deferred<{ body: unknown }>()
  let reads = 0
  playerApi(null, {
    [`GET ${lessonApi}/bookmark`]: () =>
      ++reads === 1
        ? { body: { step: null, furthestStep: null } }
        : read.promise,
    [`POST ${lessonApi}/bookmark`]: () => write.promise,
  })
  // The lesson page reads the bookmark again as soon as it opens.
  function LessonBookmark() {
    const bookmark = useBookmark(lessonRef)
    return <p>Repère {bookmark.data?.step ?? 'aucun'}</p>
  }
  await renderWithProviders(
    <Routes>
      <Route
        path={`${lessonPattern}/play`}
        element={<LessonPlayerPage userId={learner.id} />}
      />
      <Route path={lessonPattern} element={<LessonBookmark />} />
    </Routes>,
    { route: `${lessonApi}/play` },
  )
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await userEvent.click(
    screen.getByRole('link', { name: 'Voir la leçon complète' }),
  )
  await vi.waitFor(() => expect(reads).toBe(2))

  write.resolve(savedBookmark({ step: 2 }))
  expect(await screen.findByText('Repère 2')).toBeTruthy()
  // The read was answered by the server before the write.
  read.resolve({ body: { step: null, furthestStep: null } })
  await pause()
  expect(screen.getByText('Repère 2')).toBeTruthy()
})

it('lets a bookmark set on the lesson page win over a write left by the player', async () => {
  const first = deferred<ReturnType<typeof savedBookmark>>()
  let writes = 0
  const api = playerApi(null, {
    [`POST ${lessonApi}/bookmark`]: ({ body }: { body: unknown }) =>
      ++writes === 1 ? first.promise : savedBookmark(body, 3),
  })
  const { client } = await renderWithProviders(
    <Routes>
      <Route
        path={`${lessonPattern}/play`}
        element={<LessonPlayerPage userId={learner.id} />}
      />
      <Route
        path={lessonPattern}
        element={
          <ReadingBookmark
            {...lessonRef}
            stepTitles={['Ouvrir Sketcher', 'Tracer le rectangle', 'Coter']}
            contentLanguage="fr"
          />
        }
      />
    </Routes>,
    { route: `${lessonApi}/play` },
  )
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await vi.waitFor(() => expect(bookmarkWrites(api)).toEqual([{ step: 2 }]), {
    timeout: 2000,
  })
  // Step 3 waits behind the slow write when the player closes.
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  await userEvent.click(
    screen.getByRole('link', { name: 'Voir la leçon complète' }),
  )
  const select = await screen.findByRole<HTMLSelectElement>('combobox', {
    name: 'Étape',
  })
  await userEvent.selectOptions(select, '1')
  await userEvent.click(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  )

  first.resolve(savedBookmark({ step: 2 }))
  await vi.waitFor(() =>
    expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 1 }]),
  )
  await vi.waitFor(() =>
    expect(client.getQueryData(bookmarkKey(lessonRef))).toEqual({
      step: 1,
      furthestStep: 3,
    }),
  )
  await pause()
  expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 1 }])
})

it('resumes at the bookmark when a review from the start is opened again', async () => {
  const api = playerApi(2)
  // Opens the same history entry again, as a reload does.
  function Reopened() {
    const [opening, setOpening] = useState(0)
    return (
      <>
        <button type="button" onClick={() => setOpening(opening + 1)}>
          Rouvrir
        </button>
        <LessonPlayerPage key={opening} userId={learner.id} />
      </>
    )
  }
  await renderWithProviders(<Reopened />, {
    route: { pathname: `${lessonApi}/play`, state: { fromStart: true } },
    path: `${lessonPattern}/play`,
  })
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  await vi.waitFor(() => expect(bookmarkWrites(api)).toEqual([{ step: 3 }]), {
    timeout: 2000,
  })

  await userEvent.click(screen.getByRole('button', { name: 'Rouvrir' }))
  await expectFocusOn('Coter')
  await pause()
  expect(bookmarkWrites(api)).toEqual([{ step: 3 }])
})

it('shows the dimensioned drawing on the step that sets the dimensions', async () => {
  playerApi(2)
  await renderPlayer()
  await expectFocusOn('Tracer le rectangle')
  expect(screen.queryByRole('heading', { name: 'Schéma coté' })).toBeNull()
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  expect(screen.getByRole('heading', { name: 'Schéma coté' })).toBeTruthy()
})

it('answers the question in a sheet, retries and celebrates the end', async () => {
  const api = playerApi(3)
  await renderPlayer()
  await expectFocusOn('Coter')
  await userEvent.click(continueButton())

  await expectFocusOn('À toi de jouer !')
  expect(
    screen.getByRole('progressbar', { name: 'Question finale' }),
  ).toBeTruthy()
  expect(progress().getAttribute('aria-valuenow')).toBe('100')
  const check = screen.getByRole('button', { name: 'Vérifier ma réponse' })
  expect(check).toHaveProperty('disabled', true)

  await userEvent.click(screen.getByRole('radio', { name: /Le plan XZ/ }))
  await userEvent.click(check)
  const almost = await screen.findByRole('status')
  expect(almost.textContent).toBe('Pas tout à faitXZ est vertical.')
  const retry = screen.getByRole('button', { name: 'Réessayer' })
  await vi.waitFor(() => expect(document.activeElement).toBe(retry))
  expect(screen.getByRole('radio', { name: /Le plan XY/ })).toHaveProperty(
    'disabled',
    true,
  )

  await userEvent.keyboard('{Enter}')
  const first = screen.getByRole('radio', { name: /Le plan XY/ })
  await vi.waitFor(() => expect(document.activeElement).toBe(first))
  expect(screen.queryByRole('status')).toBeNull()
  expect(
    screen
      .getAllByRole('radio')
      .some((radio) => (radio as HTMLInputElement).checked),
  ).toBe(false)

  await userEvent.click(first)
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Bonne réponseXY est le plan de base.',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Continuer' }))
  expect(
    api.calls
      .filter(
        ({ method, path }) => method === 'POST' && path.endsWith('/exercise'),
      )
      .map(({ body }) => body),
  ).toEqual([{ selected: 'b' }, { selected: 'a' }])

  await expectFocusOn('Étincelle allumée !')
  expect(screen.queryByRole('progressbar')).toBeNull()
  expect(
    screen.getByText('Tu as parcouru les 3 étapes de « Première esquisse ».'),
  ).toBeTruthy()
  const next = screen.getByRole('link', {
    name: 'Continuer vers la leçon suivante',
  })
  expect(next.getAttribute('href')).toBe(
    '/paths/freecad/modules/discovery/lessons/constraints',
  )
  await userEvent.click(
    await screen.findByRole('button', {
      name: 'Marquer la leçon comme terminée',
    }),
  )
  expect(await screen.findByText('Leçon terminée')).toBeTruthy()
  expect(
    await screen.findByText('Nouveau badge obtenu — Premier pas'),
  ).toBeTruthy()
  expect(next.className).toContain('MuiButton-contained')
})

it('goes from the last step to the end when the lesson has no question', async () => {
  playerApi(3, { [`GET ${lessonApi}/exercise`]: { body: null } })
  await renderPlayer()
  await expectFocusOn('Coter')
  // Waits for the exercise answer before leaving the last step.
  await vi.waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  await new Promise((resolve) => setTimeout(resolve, 50))
  await userEvent.click(continueButton())
  await expectFocusOn('Étincelle allumée !')
  expect(screen.queryByRole('heading', { name: 'À toi de jouer !' })).toBeNull()
})

it('plays a skippable celebration, or none when motion is reduced', async () => {
  playerApi(3, { [`GET ${lessonApi}/exercise`]: { body: null } })
  const { container, unmount } = await renderPlayer()
  await expectFocusOn('Coter')
  expect(
    container.querySelector('[data-motion]')?.getAttribute('data-motion'),
  ).toBe('full')
  await userEvent.click(continueButton())
  await expectFocusOn('Étincelle allumée !')
  expect(container.querySelectorAll('[data-spark]')).toHaveLength(10)
  // Only Escape skips the animation.
  fireEvent.keyDown(window, { key: 'Enter' })
  expect(container.querySelectorAll('[data-spark]')).toHaveLength(10)
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(container.querySelectorAll('[data-spark]')).toHaveLength(0)
  unmount()

  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: reduce)',
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }))
  const reduced = await renderPlayer()
  await expectFocusOn('Coter')
  expect(
    reduced.container
      .querySelector('[data-motion]')
      ?.getAttribute('data-motion'),
  ).toBe('reduced')
  await userEvent.click(continueButton())
  await expectFocusOn('Étincelle allumée !')
  expect(reduced.container.querySelectorAll('[data-spark]')).toHaveLength(0)
  expect(
    reduced.container
      .querySelector('[data-celebration]')
      ?.getAttribute('data-celebration'),
  ).toBe('still')
})

it('stops the celebration on a click and after 1.2 s at most', async () => {
  playerApi(3, { [`GET ${lessonApi}/exercise`]: { body: null } })
  const { container } = await renderPlayer()
  await expectFocusOn('Coter')
  await userEvent.click(continueButton())
  await expectFocusOn('Étincelle allumée !')
  const celebration = container.querySelector('[data-celebration]')!
  fireEvent.click(celebration)
  expect(celebration.getAttribute('data-celebration')).toBe('still')
  cleanup()

  const again = await renderPlayer()
  await expectFocusOn('Coter')
  await userEvent.click(continueButton())
  await expectFocusOn('Étincelle allumée !')
  const playing = again.container.querySelector('[data-celebration]')!
  expect(playing.getAttribute('data-celebration')).toBe('playing')
  await vi.waitFor(
    () => expect(playing.getAttribute('data-celebration')).toBe('still'),
    { timeout: 1500 },
  )
})

it('reports a lost bookmark write and sends it again', async () => {
  let attempts = 0
  const api = playerApi(null, {
    [`POST ${lessonApi}/bookmark`]: ({ body }: { body: unknown }) =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : savedBookmark(body),
  })
  await renderPlayer()
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  expect(
    await screen.findByText(
      'Ta position n’a pas pu être enregistrée.',
      {},
      { timeout: 2000 },
    ),
  ).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await vi.waitFor(() =>
    expect(
      screen.queryByText('Ta position n’a pas pu être enregistrée.'),
    ).toBeNull(),
  )
  expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 2 }])
})

it('keeps a newer step when sending a lost write again', async () => {
  let attempts = 0
  const api = playerApi(null, {
    [`POST ${lessonApi}/bookmark`]: ({ body }: { body: unknown }) =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : savedBookmark(body),
  })
  await renderPlayer()
  await expectFocusOn('Ouvrir Sketcher')
  await userEvent.click(continueButton())
  expect(
    await screen.findByText(
      'Ta position n’a pas pu être enregistrée.',
      {},
      { timeout: 2000 },
    ),
  ).toBeTruthy()
  // The learner moves on, then retries before the new step is written.
  await userEvent.click(continueButton())
  await expectFocusOn('Coter')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await vi.waitFor(() =>
    expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 3 }]),
  )
  await pause()
  expect(bookmarkWrites(api)).toEqual([{ step: 2 }, { step: 3 }])
})

it('reports a lesson that cannot be loaded and loads it on retry', async () => {
  let attempts = 0
  playerApi(null, {
    [`GET ${lessonApi}`]: () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: lesson },
  })
  await renderPlayer()
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await expectFocusOn('Ouvrir Sketcher')
})

it('reports a bookmark that cannot be loaded', async () => {
  playerApi(null, {
    [`GET ${lessonApi}/bookmark`]: apiError('DATABASE_UNAVAILABLE', 503),
  })
  await renderPlayer()
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
})

it('plays the lesson in English without a next lesson', async () => {
  playerApi(3, {
    'GET /paths/freecad': {
      body: {
        ...course,
        modules: [
          { ...course.modules[0]!, lessons: [course.modules[0]!.lessons[0]!] },
        ],
      },
    },
    [`GET ${lessonApi}/exercise`]: { body: null },
    [`GET ${lessonApi}/completion`]: { body: { completedAt } },
  })
  await renderPlayer('en')
  await expectFocusOn('Coter')
  expect(screen.getByRole('progressbar', { name: 'Step 3 of 3' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await expectFocusOn('Spark lit!')
  expect(screen.getByText('Lesson completed')).toBeTruthy()
  expect(screen.queryByRole('link', { name: /next lesson/ })).toBeNull()
  expect(
    screen.getByRole('link', { name: 'View the full lesson' }),
  ).toBeTruthy()
})

it('checks an answer again after a failed check', async () => {
  let attempts = 0
  playerApi(3, {
    [`POST ${lessonApi}/exercise`]: () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: results.a },
  })
  await renderPlayer()
  await expectFocusOn('Coter')
  await userEvent.click(continueButton())
  await expectFocusOn('À toi de jouer !')
  await userEvent.click(screen.getByRole('radio', { name: /Le plan XY/ }))
  await userEvent.click(
    screen.getByRole('button', { name: 'Vérifier ma réponse' }),
  )
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect((await screen.findByRole('status')).textContent).toBe(
    'Bonne réponseXY est le plan de base.',
  )
})

it('reloads a question that could not be loaded', async () => {
  let attempts = 0
  playerApi(3, {
    [`GET ${lessonApi}/exercise`]: () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: exercise },
  })
  await renderPlayer()
  await expectFocusOn('Coter')
  await userEvent.click(continueButton())
  await expectFocusOn('À toi de jouer !')
  expect(screen.getByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('radiogroup', { name: exercise.prompt }),
  ).toBeTruthy()
})

it('says when the question is only available in French', async () => {
  playerApi(3)
  await renderPlayer('en')
  await expectFocusOn('Coter')
  await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
  await expectFocusOn('Your turn!')
  expect(
    await screen.findByText('This content is available in French.'),
  ).toBeTruthy()
  expect(
    screen.getByRole('progressbar', { name: 'Final question' }),
  ).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  await expectFocusOn('Coter')
  expect(screen.getByRole('progressbar', { name: 'Step 3 of 3' })).toBeTruthy()
})
