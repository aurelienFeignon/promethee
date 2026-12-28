import { AccessibilityInfo, BackHandler, ScrollView, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native'
import { App } from './App'
import { CourseArt } from './learning/parts'
import {
  apiError,
  info,
  learning,
  lessonPath,
  mockApi,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
  homeReads,
} from './test/api'
import type { Sent } from './test/api'
import { appState, pullToRefresh } from './test/screen'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

const firstSketchResume = {
  body: {
    resume: {
      course: { slug: 'freecad', title: 'FreeCAD', locale: 'fr' },
      module: { slug: 'discovery', title: 'Découverte', locale: 'fr' },
      lesson: {
        slug: 'first-sketch',
        title: 'Première esquisse',
        locale: 'fr',
        minutes: 20,
        stepCount: 3,
      },
      step: 2,
    },
  },
}

/** A server keeping the bookmark, the completion and the answers. */
function lessonServer(overrides: Record<string, unknown> = {}) {
  const state = {
    bookmark: { step: 2 as number | null, furthestStep: 2 as number | null },
    completedAt: null as string | null,
    realization: null as (typeof learning.artifacts.entries)[number] | null,
    answer: null as object | null,
  }
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': firstSketchResume,
    'GET /me/progress': { body: learning.progress },
    'GET /me/rewards': {
      body: {
        lessons: 1,
        points: 10,
        badges: [
          {
            id: 'first-lesson',
            current: 1,
            goal: 1,
            earnedAt: '2026-12-24T12:00:00.000Z',
          },
        ],
      },
    },
    'GET /paths': { body: learning.catalog },
    'GET /paths/freecad': { body: learning.course },
    [`GET ${lessonPath}`]: { body: learning.lesson },
    [`GET ${lessonPath}/bookmark`]: () => ({ body: state.bookmark }),
    [`POST ${lessonPath}/bookmark`]: ({ body }: Sent) => {
      const { step } = body as { step: number }
      state.bookmark = {
        step,
        furthestStep: Math.max(step, state.bookmark.furthestStep ?? 0),
      }
      return { body: state.bookmark }
    },
    [`GET ${lessonPath}/completion`]: () => ({
      body: { completedAt: state.completedAt },
    }),
    [`POST ${lessonPath}/completion`]: () => {
      state.completedAt = '2026-12-24T12:00:00.000Z'
      return { body: { completedAt: state.completedAt } }
    },
    [`GET ${lessonPath}/exercise`]: () => ({
      body: { ...learning.exercise, result: state.answer },
    }),
    [`POST ${lessonPath}/exercise`]: ({ body }: Sent) => {
      const { selected } = body as { selected: string }
      state.answer = {
        selected,
        correct: selected === 'a',
        explanation: 'Une cote fixe une longueur.',
      }
      return { body: state.answer }
    },
    // Most lessons open no tool: they have no quiz.
    [`GET ${lessonPath}/quiz`]: { body: null },
    [`GET ${lessonPath}/realization`]: () => ({
      body: {
        realization: state.realization && {
          ...state.realization,
          attachedAt: '2026-12-24T12:00:00.000Z',
        },
      },
    }),
    [`PUT ${lessonPath}/realization`]: () => {
      state.realization = learning.artifacts.entries[0]!
      return {
        body: {
          realization: {
            ...state.realization,
            attachedAt: '2026-12-24T12:00:00.000Z',
          },
        },
      }
    },
    [`DELETE ${lessonPath}/realization`]: () => {
      state.realization = null
      return { status: 204 }
    },
    'GET /artifacts': { body: learning.artifacts },
    ...overrides,
  } as Parameters<typeof mockApi>[0])
  return { calls, state }
}

async function openLessonFromResume(retry: number | false = false) {
  await render(<App server={server} retry={retry} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Reprendre la leçon' }),
  )
  expect(
    await screen.findByRole('header', { name: 'Première esquisse' }),
  ).toBeOnTheScreen()
}

/** Walking through several screens, each waiting up to 5 s. */
const multiScreen = 20_000

/** Android back button: the handlers the app registered, latest last. */
function hardwareBack() {
  type Handler = Parameters<typeof BackHandler.addEventListener>[1]
  const handlers: Handler[] = []
  jest
    .spyOn(BackHandler, 'addEventListener')
    .mockImplementation((_event, handler) => {
      handlers.push(handler)
      return {
        remove: () => void handlers.splice(handlers.indexOf(handler), 1),
      }
    })
  return {
    press: () => act(() => void handlers.at(-1)?.({} as never)),
    count: () => handlers.length,
  }
}

afterEach(() => jest.restoreAllMocks())

it(
  'browses the catalogue, a course and a lesson, then comes back',
  async () => {
    const pad = '/paths/freecad/modules/parts/lessons/pad'
    const { calls } = lessonServer({
      // The next lesson is only opened, then left.
      [`GET ${pad}`]: apiError('NOT_FOUND', 404),
      [`GET ${pad}/bookmark`]: apiError('NOT_FOUND', 404),
      [`GET ${pad}/completion`]: apiError('NOT_FOUND', 404),
    })
    const back = hardwareBack()
    await render(<App server={server} retry={false} />)
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Explorer les parcours' }),
    )

    // Catalogue: audience, the learner's age, progress and the French notice.
    expect(
      await screen.findByRole('header', { name: 'FreeCAD' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Dès 9 ans')).toBeOnTheScreen()
    expect(screen.getByText('Adapté à ton âge')).toBeOnTheScreen()
    expect(screen.getByText('12–14 ans')).toBeOnTheScreen()
    expect(await screen.findByText('En cours')).toBeOnTheScreen()
    expect(
      screen.getByRole('progressbar', { name: '1 leçon terminée sur 3' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('1/3 leçons')).toBeOnTheScreen()
    // The Stitch illustrations of the courses, hidden from screen readers.
    for (const slug of ['freecad', 'electronics']) {
      expect(screen.getByTestId(`course-art-${slug}`)).toHaveProp(
        'accessible',
        false,
      )
    }
    expect(
      screen.getByText('Ce contenu est disponible en français.'),
    ).toBeOnTheScreen()
    expect(
      calls.find(({ path }) => path === '/paths')!.headers['accept-language'],
    ).toBe('fr')

    await fireEvent.press(
      screen.getByRole('button', { name: 'Voir le parcours · FreeCAD' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Chemin pédagogique' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('MODULE 1 · EN COURS')).toBeOnTheScreen()
    expect(screen.getByText('MODULE 2 · À DÉCOUVRIR')).toBeOnTheScreen()
    expect(screen.getByText('1/2 leçons')).toBeOnTheScreen()
    expect(screen.getByTestId('course-art-freecad')).toBeOnTheScreen()

    await fireEvent.press(
      screen.getByRole('link', { name: 'Première esquisse, 20 minutes' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Première esquisse' }),
    ).toBeOnTheScreen()
    expect(await screen.findByText(/Leçon 2 sur 2/)).toBeOnTheScreen()

    // The next lesson follows across modules; back returns to this one.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Leçon suivante · Protrusion' }),
    )
    await waitFor(() =>
      expect(
        sentTo(calls, 'GET', '/paths/freecad/modules/parts/lessons/pad'),
      ).toHaveLength(1),
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    expect(
      await screen.findByRole('header', { name: 'Première esquisse' }),
    ).toBeOnTheScreen()
    // Published content is kept: moving between lessons reloads no course.
    expect(sentTo(calls, 'GET', '/paths/freecad')).toHaveLength(1)

    // The Android back button returns to the course, then the catalogue.
    await back.press()
    expect(
      await screen.findByRole('header', { name: 'Chemin pédagogique' }),
    ).toBeOnTheScreen()
    await back.press()
    expect(
      await screen.findByRole('button', { name: 'Voir le parcours · FreeCAD' }),
    ).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Accueil' }))
    expect(await screen.findByText('Bonjour Louve !')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Retour' })).toBeNull()
    // From home, the back button leaves the app to Android.
    expect(back.count()).toBe(0)
  },
  multiScreen,
)

it('opens the lesson of the resume card with its objective, diagram and help', async () => {
  lessonServer()
  await openLessonFromResume()
  expect(
    screen.getByText('Tracer un rectangle de 40 × 25 mm.'),
  ).toBeOnTheScreen()
  expect(screen.getByText('20 minutes')).toBeOnTheScreen()
  expect(screen.getByText('3 étapes')).toBeOnTheScreen()
  expect(screen.getByText('Première fois dans FreeCAD ?')).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'Schéma coté' })).toBeOnTheScreen()
  expect(screen.getByText(/Rectangle de 40 × 25 mm/)).toBeOnTheScreen()
  expect(screen.getByText('Peu importe la taille.')).toBeOnTheScreen()
  // The figure of step 2 is one image, named by its alternative text.
  const figure = screen.getByRole('image', {
    name: 'Rectangle de 40 sur 25 mm posé sur l’origine.',
  })
  expect(figure).toBeOnTheScreen()
  expect(
    screen.getAllByRole('image', { name: /Rectangle de 40 sur 25/ }),
  ).toHaveLength(1)

  // Step 1 is done, step 2 holds the bookmark.
  expect(await screen.findByText('1 / 3 faites')).toBeOnTheScreen()
  expect(screen.getByText('Repère 2 / 3')).toBeOnTheScreen()
  expect(
    screen.getByRole('checkbox', { name: 'Étape faite · Ouvrir Sketcher' }),
  ).toBeChecked()

  // « Je suis bloqué » unfolds its hints.
  const help = screen.getByRole('button', {
    name: 'Je suis bloqué dans FreeCAD',
  })
  expect(screen.queryByText(/Tu ne vois pas le menu/)).toBeNull()
  await fireEvent.press(help)
  expect(help).toBeExpanded()
  expect(screen.getByText(/Tu ne vois pas le menu/)).toBeOnTheScreen()

  // The breadcrumb leads to the course.
  await fireEvent.press(screen.getByRole('link', { name: 'FreeCAD' }))
  expect(
    await screen.findByRole('header', { name: 'Chemin pédagogique' }),
  ).toBeOnTheScreen()
})

it('ticks the steps, then completes the lesson with the last one', async () => {
  const { calls } = lessonServer()
  await openLessonFromResume()
  await screen.findByText('1 / 3 faites')

  await fireEvent.press(
    screen.getByRole('checkbox', { name: 'Étape faite · Tracer' }),
  )
  expect(await screen.findByText('2 / 3 faites')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `${lessonPath}/bookmark`).at(-1)!.body).toEqual({
    step: 3,
  })
  expect(
    screen.getByRole('checkbox', { name: 'Étape faite · Tracer' }),
  ).toBeDisabled()

  await fireEvent.press(
    screen.getByRole('checkbox', { name: 'Étape faite · Coter' }),
  )
  expect(await screen.findByText('Leçon terminée')).toBeOnTheScreen()
  expect(await screen.findByText('3 / 3 faites')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `${lessonPath}/completion`)).toHaveLength(1)
  expect(
    await screen.findByText('Nouveau badge obtenu — Premier pas'),
  ).toBeOnTheScreen()
  expect(
    screen.queryByRole('button', { name: 'Marquer la leçon comme terminée' }),
  ).toBeNull()
  // Back home, the resume card is reloaded.
  await fireEvent.press(screen.getByRole('button', { name: 'Accueil' }))
  await waitFor(() =>
    expect(sentTo(calls, 'GET', '/me/resume').length).toBeGreaterThan(1),
  )
})

it('completes the lesson from its button and reports a failed tick', async () => {
  const { calls } = lessonServer({
    [`POST ${lessonPath}/bookmark`]: apiError('INTERNAL_ERROR', 500),
  })
  await openLessonFromResume()
  await fireEvent.press(
    await screen.findByRole('checkbox', { name: 'Étape faite · Tracer' }),
  )
  expect(await screen.findByText('Une erreur est survenue.')).toBeOnTheScreen()
  expect(screen.getByText('1 / 3 faites')).toBeOnTheScreen()

  await fireEvent.press(
    screen.getByRole('button', { name: 'Marquer la leçon comme terminée' }),
  )
  expect(await screen.findByText('Leçon terminée')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `${lessonPath}/completion`)).toHaveLength(1)
})

it('moves the reading bookmark and scrolls back to it', async () => {
  const { calls } = lessonServer()
  const scrollTo = jest.fn()
  const content = {}
  jest
    .spyOn(ScrollView.prototype as never, 'getInnerViewRef' as never)
    .mockReturnValue(content as never)
  jest
    .spyOn(ScrollView.prototype as never, 'scrollTo' as never)
    .mockImplementation(scrollTo as never)
  // The step tile lies 120 dp down the page.
  jest
    .spyOn(View.prototype as never, 'measureLayout' as never)
    .mockImplementation(((
      _relative: unknown,
      onSuccess: (x: number, y: number) => void,
    ) => onSuccess(0, 120)) as never)
  await openLessonFromResume()

  const steps = screen
  await screen.findByRole('button', { name: 'Enregistrer le repère' })
  expect(steps.getByRole('radio', { name: 'Tracer' })).toBeChecked()
  const save = screen.getByRole('button', { name: 'Enregistrer le repère' })
  expect(save).toBeDisabled()
  await fireEvent.press(steps.getByRole('radio', { name: 'Coter' }))
  expect(steps.getByRole('radio', { name: 'Coter' })).toBeChecked()
  await fireEvent.press(save)
  expect(await screen.findByText('Repère enregistré.')).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', `${lessonPath}/bookmark`)[0]!.body).toEqual({
    step: 3,
  })
  expect(screen.getByText('Repère 3 / 3')).toBeOnTheScreen()
  expect(screen.getByText('2 / 3 faites')).toBeOnTheScreen()

  await fireEvent.press(
    screen.getByRole('button', { name: 'Reprendre à l’étape 3' }),
  )
  await waitFor(() => expect(scrollTo).toHaveBeenCalledWith({ y: 104 }))
})

it('checks the answers of the exercise and keeps the last one', async () => {
  const { calls } = lessonServer()
  await openLessonFromResume()
  const submit = () =>
    screen.getByRole('button', { name: 'Vérifier ma réponse' })
  await screen.findByRole('radio', { name: 'Une coïncidence' })
  expect(submit()).toBeDisabled()
  await fireEvent.press(screen.getByRole('radio', { name: 'Une coïncidence' }))
  await fireEvent.press(submit())
  expect(await screen.findByText(/Essaie encore/)).toBeOnTheScreen()
  expect(screen.getByText(/Une cote fixe une longueur/)).toBeOnTheScreen()
  expect(screen.getByText('À revoir')).toBeOnTheScreen()
  expect(submit()).toBeDisabled()

  await fireEvent.press(screen.getByRole('radio', { name: 'Une cote' }))
  await fireEvent.press(submit())
  expect(await screen.findByText(/Bonne réponse/)).toBeOnTheScreen()
  expect(screen.getByText('Réussi')).toBeOnTheScreen()
  expect(
    sentTo(calls, 'POST', `${lessonPath}/exercise`).map(({ body }) => body),
  ).toEqual([{ selected: 'b' }, { selected: 'a' }])
})

it('attaches a realization from the library, then removes it', async () => {
  const { calls } = lessonServer()
  await openLessonFromResume()
  expect(
    await screen.findByText('Aucune réalisation rattachée à cette leçon.'),
  ).toBeOnTheScreen()
  const attach = screen.getByRole('button', {
    name: 'Rattacher ma réalisation',
  })
  expect(attach).toBeDisabled()
  await fireEvent.press(screen.getByRole('radio', { name: 'plaque.stl' }))
  await fireEvent.press(attach)
  expect(await screen.findByText('Réalisation enregistrée.')).toBeOnTheScreen()
  expect(sentTo(calls, 'PUT', `${lessonPath}/realization`)[0]!.body).toEqual({
    artifactId: learning.artifacts.entries[0]!.id,
  })
  expect(calls.find(({ path }) => path === '/artifacts')!.url).toContain(
    'mine=true',
  )

  await fireEvent.press(
    screen.getByRole('button', { name: 'Retirer plaque.stl de la leçon' }),
  )
  expect(
    await screen.findByText(
      'Réalisation retirée. Le fichier reste dans la bibliothèque.',
    ),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'DELETE', `${lessonPath}/realization`)).toHaveLength(1)
})

it('tells where to upload when the learner has no file', async () => {
  lessonServer({ 'GET /artifacts': { body: { entries: [], hasMore: false } } })
  await openLessonFromResume()
  expect(
    await screen.findByText('Tu n’as encore déposé aucun fichier STL.'),
  ).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Déposer un fichier dans la bibliothèque',
    }),
  )
  expect(
    await screen.findByRole('header', { name: 'Déposer un fichier STL' }),
  ).toBeOnTheScreen()
  // The library reads its own list, empty too.
  expect(
    await screen.findByText('Aucun fichier STL dans l’atelier.'),
  ).toBeOnTheScreen()
})

it(
  'uploads a file from the lesson, then attaches it at once',
  async () => {
    const uploaded = {
      ...learning.artifacts.entries[0]!,
      id: '0b6c3c1a-6f1e-4c2a-9a39-6a0f2b9e0002',
      filename: 'support.stl',
    }
    let files: (typeof uploaded)[] = []
    const { calls } = lessonServer({
      'GET /artifacts': () => ({ body: { entries: files, hasMore: false } }),
      'GET file:///cache/support.stl': { body: { size: 2048 } },
      'POST /artifacts': () => {
        files = [uploaded]
        return { status: 201, body: uploaded }
      },
      [`PUT ${lessonPath}/realization`]: () => ({
        body: {
          realization: { ...uploaded, attachedAt: '2026-12-24T12:00:00.000Z' },
        },
      }),
    })
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [
        {
          name: 'support.stl',
          size: 2048,
          uri: 'file:///cache/support.stl',
          mimeType: 'application/octet-stream',
          lastModified: 0,
        },
      ],
    })
    await openLessonFromResume()
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Déposer un fichier dans la bibliothèque',
      }),
    )
    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Choisir un fichier · Aucun fichier choisi',
      }),
    )
    expect(await screen.findByText('support.stl')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
    expect(
      await screen.findByText('support.stl est déposé dans la bibliothèque.'),
    ).toBeOnTheScreen()
    const [sent] = sentTo(calls, 'POST', '/artifacts')
    expect(sent!.headers['x-artifact-name']).toBe('support.stl')
    expect(sent!.body).toEqual({ size: 2048 })
    expect(
      screen.getByRole('header', { name: 'support.stl' }),
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    await fireEvent.press(
      await screen.findByRole('radio', { name: 'support.stl' }),
    )
    await fireEvent.press(
      screen.getByRole('button', { name: 'Rattacher ma réalisation' }),
    )
    expect(
      await screen.findByText('Réalisation enregistrée.'),
    ).toBeOnTheScreen()
  },
  multiScreen,
)

it(
  'leads from a completed lesson to all the badges',
  async () => {
    lessonServer({
      [`GET ${lessonPath}/completion`]: {
        body: { completedAt: '2026-12-24T12:00:00.000Z' },
      },
      'GET /me/skills': { body: [] },
    })
    await openLessonFromResume()
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Voir mes badges' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Mes badges et mes points' }),
    ).toBeOnTheScreen()
    expect(await screen.findByText('10 points')).toBeOnTheScreen()
  },
  multiScreen,
)

it('shows an unavailable lesson and retries it', async () => {
  let attempts = 0
  lessonServer({
    [`GET ${lessonPath}`]: () =>
      ++attempts === 1 ? apiError('NOT_FOUND', 404) : { body: learning.lesson },
    'GET /paths/freecad': apiError('INTERNAL_ERROR', 500),
  })
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Reprendre la leçon' }),
  )
  expect(
    await screen.findByText('La ressource est introuvable.'),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
  // Without its course, the lesson stays readable with a plain way back.
  expect(
    await screen.findByRole('header', { name: 'Première esquisse' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('link', { name: 'Retour au parcours' }),
  ).toBeOnTheScreen()
})

it('invites to choose a course when there is nothing to resume', async () => {
  lessonServer({
    'GET /me/resume': { body: { resume: null } },
    'GET /paths': { body: [] },
  })
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Choisir un parcours' }),
  )
  expect(
    await screen.findByText('Aucun parcours publié pour le moment.'),
  ).toBeOnTheScreen()
})

it('keeps the empty resume card when its reload fails', async () => {
  lessonServer({ 'GET /me/resume': { body: { resume: null } } })
  await render(<App server={server} retry={false} />)
  await screen.findByRole('button', { name: 'Choisir un parcours' })
  globalThis.fetch = jest.fn(async () => {
    throw new TypeError('Network request failed')
  }) as unknown as typeof fetch
  await pullToRefresh()
  expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
  expect(
    screen.getByRole('button', { name: 'Choisir un parcours' }),
  ).toBeOnTheScreen()
})

it('starts a lesson without bookmark from the resume card', async () => {
  lessonServer({
    'GET /me/resume': {
      body: { resume: { ...resume.body.resume, step: null } },
    },
  })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByRole('button', { name: 'Commencer la leçon' }),
  ).toBeOnTheScreen()
  expect(screen.getByText('Prochaine leçon · 15 minutes')).toBeOnTheScreen()
  expect(screen.queryByRole('progressbar')).toBeNull()
})

it('writes the bookmark once at a time and waits for the completion', async () => {
  let release = () => {}
  let loadCompletion = () => {}
  const { state } = lessonServer({
    [`GET ${lessonPath}/completion`]: () =>
      new Promise((resolve) => {
        loadCompletion = () => resolve({ body: { completedAt: null } })
      }),
    [`POST ${lessonPath}/bookmark`]: ({ body }: Sent) =>
      new Promise((resolve) => {
        release = () => {
          const { step } = body as { step: number }
          state.bookmark = { step, furthestStep: step }
          resolve({ body: state.bookmark })
        }
      }),
  })
  await openLessonFromResume()
  const tracer = await screen.findByRole('checkbox', {
    name: 'Étape faite · Tracer',
  })
  // Without the completion, ticking could complete an old lesson again.
  expect(tracer).toBeDisabled()
  await act(async () => loadCompletion())
  await waitFor(() => expect(tracer).toBeEnabled())

  await fireEvent.press(tracer)
  // While the tick is saved, the bookmark cannot move.
  await waitFor(() =>
    expect(
      screen.getByRole('radio', { name: 'Ouvrir Sketcher' }),
    ).toBeDisabled(),
  )
  expect(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  ).toBeDisabled()
  await act(async () => release())
  expect(await screen.findByText('2 / 3 faites')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('radio', { name: 'Ouvrir Sketcher' }))
  expect(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  ).toBeEnabled()
})

it('keeps the lesson usable when the network is lost on return', async () => {
  const comeBack = appState()
  const { calls } = lessonServer()
  await openLessonFromResume()
  const tracer = await screen.findByRole('checkbox', {
    name: 'Étape faite · Tracer',
  })
  await waitFor(() => expect(tracer).toBeEnabled())
  const reads = calls.length

  // The phone wakes up without network: every request fails.
  const offline = jest.fn(async () => {
    throw new TypeError('Network request failed')
  })
  globalThis.fetch = offline as unknown as typeof fetch
  // Back to the foreground, the lesson is not read again.
  await comeBack()
  expect(offline).not.toHaveBeenCalled()
  expect(calls).toHaveLength(reads)

  // Pulled down, the reload fails, yet what was read stays usable.
  await pullToRefresh()
  expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0)
  expect(
    screen.getByRole('checkbox', { name: 'Étape faite · Tracer' }),
  ).toBeEnabled()
  expect(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('button', { name: 'Marquer la leçon comme terminée' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByText('Quelle contrainte fixe une longueur ?'),
  ).toBeOnTheScreen()
})

it('draws no illustration for a course without one', async () => {
  await render(<CourseArt slug="woodwork" />)
  expect(screen.queryByTestId('course-art-woodwork')).toBeNull()
})

it('turns an open lesson into « ask your parent » once its code is refused', async () => {
  const refused = apiError('PRIVILEGE_REQUIRED', 403, {
    privilege: 'courses.read',
  })
  lessonServer({ [`POST ${lessonPath}/completion`]: refused })
  await openLessonFromResume()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Marquer la leçon comme terminée' }),
  )
  // The lesson read on screen takes the refusal, and loses its content.
  expect(
    (await screen.findAllByText(/^Demande à ton parent/)).length,
  ).toBeGreaterThan(0)
  await waitFor(() =>
    expect(screen.queryByText('Crée une esquisse.')).toBeNull(),
  )
})

describe('quiz of a lesson', () => {
  const quizPath = `${lessonPath}/quiz`
  const failed = {
    answers: ['a', 'a', 'c'],
    passed: false,
    questions: [
      { correct: true },
      { correct: false, explanation: 'On sort de la pièce et on prévient.' },
      { correct: true },
    ],
  }
  const passed = {
    answers: ['a', 'b', 'c'],
    passed: true,
    questions: [{ correct: true }, { correct: true }, { correct: true }],
  }
  const submit = () =>
    screen.getByRole('button', { name: 'Vérifier mes réponses' })
  // A group of radios is no element of its own for the queries by role.
  const question = (prompt: string) => screen.getByLabelText(prompt)
  const choose = async (prompt: string, answer: string) =>
    fireEvent.press(
      within(question(prompt)).getByRole('radio', { name: answer }),
    )
  const answerAll = async (second: string) => {
    await choose('Qui lance l’impression ?', 'L’adulte')
    await choose('Que fait-on si ça sent le brûlé ?', second)
    await choose('Quelle hauteur de couche ?', '0,20 mm')
  }
  const summaryOf = (text: string | RegExp) => screen.findByText(text)

  /** A server correcting the attempts as the API does. */
  function quizServer(overrides: Record<string, unknown> = {}) {
    let last: typeof failed | typeof passed | null = null
    return lessonServer({
      [`GET ${quizPath}`]: () => ({
        body: { ...learning.quiz, passed: last === passed, attempt: last },
      }),
      [`POST ${quizPath}/attempts`]: ({ body }: Sent) => {
        const { answers } = body as { answers: string[] }
        last = answers[1] === 'b' ? passed : failed
        return { body: last }
      },
      ...overrides,
    })
  }

  it('shows nothing when the lesson has no quiz', async () => {
    const { calls } = lessonServer()
    await openLessonFromResume()
    await waitFor(() => expect(sentTo(calls, 'GET', quizPath)).toHaveLength(1))
    await screen.findByRole('radio', { name: 'Une cote' })
    expect(screen.queryByRole('header', { name: 'Quiz' })).toBeNull()
    expect(screen.queryByText('Chargement du quiz…')).toBeNull()
  })

  it('waits for an answer to each question, and says so', async () => {
    quizServer()
    await openLessonFromResume()
    expect(
      await screen.findByRole('header', { name: 'Quiz' }),
    ).toBeOnTheScreen()
    await screen.findByLabelText('Quelle hauteur de couche ?')
    expect(screen.getByText(/^Trois questions sur ce que/)).toBeOnTheScreen()
    const help = 'Choisis une réponse à chacune des trois questions.'
    expect(submit()).toBeDisabled()
    expect(submit()).toHaveProp('accessibilityHint', help)
    expect(screen.getByText(help)).toBeOnTheScreen()
    await choose('Qui lance l’impression ?', 'L’adulte')
    await choose('Quelle hauteur de couche ?', '0,20 mm')
    expect(submit()).toBeDisabled()
    expect(
      within(question('Qui lance l’impression ?')).getByRole('radio', {
        name: 'L’adulte',
      }),
    ).toBeChecked()
    await choose('Que fait-on si ça sent le brûlé ?', 'On attend la fin')
    expect(submit()).toBeEnabled()
    expect(submit().props.accessibilityHint).toBeUndefined()
    expect(screen.queryByText(help)).toBeNull()
  })

  it('corrects each question, focuses the result, then passes on a retry', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility')
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent')
    const { calls } = quizServer()
    await openLessonFromResume()
    await screen.findByLabelText('Quelle hauteur de couche ?')
    await answerAll('On attend la fin')
    await fireEvent.press(submit())

    const failure = /^Pas tout à fait/
    expect(await summaryOf(failure)).toBeOnTheScreen()
    expect(screen.getAllByText('Juste')).toHaveLength(2)
    // The question to review and the label of the panel.
    expect(screen.getAllByText('À revoir')).toHaveLength(2)
    expect(
      screen.getByText(/On sort de la pièce et on prévient\./),
    ).toBeOnTheScreen()
    // The answers are frozen; the summary takes the focus, its one voice:
    // neither it nor the notes of the questions are live regions.
    expect(screen.getByRole('radio', { name: 'L’adulte' })).toBeDisabled()
    expect(
      screen.queryByRole('button', { name: 'Vérifier mes réponses' }),
    ).toBeNull()
    // The boxes of the messages, not the texts inside them.
    const notes = screen
      .getAllByRole('text', { name: /^(Juste|À revoir|Pas)/ })
      .filter(({ props }) => props.accessibilityRole === 'text')
    expect(notes).toHaveLength(4)
    for (const note of notes)
      expect(note).toHaveProp('accessibilityLiveRegion', 'none')
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1))
    expect(focus).toHaveBeenLastCalledWith(expect.anything(), 'focus')

    // « Réessayer » clears the choices and focuses the first one.
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }))
    expect(screen.getByRole('radio', { name: 'L’adulte' })).not.toBeChecked()
    expect(screen.queryByText('Juste')).toBeNull()
    expect(submit()).toBeDisabled()
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2))

    await answerAll('On sort et on prévient l’adulte')
    await fireEvent.press(submit())
    // Not completed yet: the summary asks to complete the lesson too.
    expect(
      await summaryOf(/^Quiz réussi ! Termine aussi la leçon/),
    ).toBeOnTheScreen()
    expect(screen.getAllByText('Juste')).toHaveLength(3)
    expect(screen.getByText('Réussi')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(3))
    expect(announce).not.toHaveBeenCalled()
    expect(
      sentTo(calls, 'POST', `${quizPath}/attempts`).map(({ body }) => body),
    ).toEqual([{ answers: ['a', 'a', 'c'] }, { answers: ['a', 'b', 'c'] }])
  })

  it('stays passed when the last attempt, corrected again, is wrong', async () => {
    const { state } = lessonServer({
      [`GET ${quizPath}`]: {
        body: { ...learning.quiz, passed: true, attempt: failed },
      },
    })
    state.completedAt = '2026-12-24T12:00:00.000Z'
    await openLessonFromResume()
    expect(
      await summaryOf(
        'Quiz réussi ! Cette leçon compte maintenant pour l’outil qui en dépend.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByText('Réussi')).toBeOnTheScreen()
    expect(screen.queryByText(/^Pas tout à fait/)).toBeNull()
    // The question corrected again still shows its explanation.
    expect(
      screen.getByText(/On sort de la pièce et on prévient\./),
    ).toBeOnTheScreen()
  })

  it('tells too many attempts, then sends the answers again', async () => {
    let refused = true
    const { calls } = quizServer({
      [`POST ${quizPath}/attempts`]: () => {
        if (!refused) return { body: failed }
        refused = false
        return apiError('TOO_MANY_ATTEMPTS', 429)
      },
    })
    await openLessonFromResume()
    await screen.findByLabelText('Quelle hauteur de couche ?')
    await answerAll('On attend la fin')
    await fireEvent.press(submit())
    expect(
      await screen.findByText(
        'Trop de tentatives. Attends un moment avant de réessayer.',
      ),
    ).toBeOnTheScreen()
    // The choices stay, and the same answers go again.
    expect(screen.getByRole('radio', { name: 'L’adulte' })).toBeChecked()
    await fireEvent.press(submit())
    expect(await summaryOf(/^Pas tout à fait/)).toBeOnTheScreen()
    expect(screen.queryByText(/^Trop de tentatives/)).toBeNull()
    expect(
      sentTo(calls, 'POST', `${quizPath}/attempts`).map(({ body }) => body),
    ).toEqual([{ answers: ['a', 'a', 'c'] }, { answers: ['a', 'a', 'c'] }])
  })

  it('fails the attempt without network, and tells it', async () => {
    const network = { online: true }
    const offline = () => {
      if (!network.online) throw new TypeError('Network request failed')
    }
    quizServer({
      [`POST ${quizPath}/attempts`]: () => {
        offline()
        return { body: passed }
      },
    })
    await openLessonFromResume()
    await screen.findByLabelText('Quelle hauteur de couche ?')
    await answerAll('On sort et on prévient l’adulte')
    network.online = false
    await fireEvent.press(submit())
    expect(
      await screen.findByText('Impossible de joindre l’API.'),
    ).toBeOnTheScreen()
    expect(await screen.findByText(/^Pas de réseau/)).toBeOnTheScreen()
    expect(submit()).toBeEnabled()
  })

  it('shows nothing of a quiz it could not read without network', async () => {
    const { calls } = lessonServer({
      [`GET ${quizPath}`]: () => {
        throw new TypeError('Network request failed')
      },
    })
    // The app retries a failed read, but not the quiz without network.
    await openLessonFromResume(2)
    await waitFor(() => expect(sentTo(calls, 'GET', quizPath)).toHaveLength(1))
    await waitFor(
      () => expect(screen.queryByText('Chargement du quiz…')).toBeNull(),
      { timeout: 500 },
    )
    expect(sentTo(calls, 'GET', quizPath)).toHaveLength(1)
    // Neither the panel nor the error: the network notice tells it.
    expect(screen.queryByRole('header', { name: 'Quiz' })).toBeNull()
    expect(screen.queryByText('Impossible de joindre l’API.')).toBeNull()
  })

  it('names no tool for a lesson that opens none', async () => {
    const { state } = quizServer({
      [`GET ${quizPath}`]: {
        body: {
          ...learning.quiz,
          opensTool: false,
          passed: true,
          attempt: passed,
        },
      },
    })
    state.completedAt = '2026-12-24T12:00:00.000Z'
    await openLessonFromResume()
    expect(await summaryOf('Quiz réussi !')).toBeOnTheScreen()
    expect(
      screen.getByText(
        'Trois questions sur ce que tu viens d’apprendre. Réponds juste aux trois en une fois. Prends ton temps : tu peux réessayer autant de fois que tu veux.',
      ),
    ).toBeOnTheScreen()
    expect(screen.queryByText(/outil/)).toBeNull()
  })

  it('speaks English, and asks the quiz in that language', async () => {
    const { calls } = quizServer()
    await openLessonFromResume()
    await screen.findByLabelText('Quelle hauteur de couche ?')
    await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
    expect(
      await screen.findByRole('button', { name: 'Check my answers' }),
    ).toBeDisabled()
    expect(
      screen.getByText('Choose an answer to each of the three questions.'),
    ).toBeOnTheScreen()
    expect(
      sentTo(calls, 'GET', quizPath).at(-1)!.headers['accept-language'],
    ).toBe('en')
  })

  it('offers to reload a quiz refused by the API', async () => {
    let reads = 0
    lessonServer({
      [`GET ${quizPath}`]: () =>
        ++reads === 1
          ? apiError('INTERNAL_ERROR', 500)
          : { body: learning.quiz },
    })
    await openLessonFromResume()
    const panel = await screen.findByRole('header', { name: 'Quiz' })
    expect(panel).toBeOnTheScreen()
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Réessayer' }),
    )
    expect(
      await screen.findByLabelText('Quelle hauteur de couche ?'),
    ).toBeOnTheScreen()
  })
})
