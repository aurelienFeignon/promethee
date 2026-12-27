import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { App } from './App'
import {
  apiError,
  info,
  learning,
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
import { id, multiScreen } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const day = '2026-12-20T10:00:00.000Z'

const rewards = {
  lessons: 3,
  points: 30,
  badges: [
    { id: 'first-lesson', current: 1, goal: 1, earnedAt: day },
    { id: 'five-lessons', current: 3, goal: 5, earnedAt: null },
  ],
}

const evidence = {
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
  title: 'Première esquisse',
  locale: 'fr',
}

const skill = {
  skill: 'freecad-first-sketch',
  level: 'GUIDED_PRACTICE',
  badge: 'first-sketch',
  earnedAt: day,
  exercisePassedAt: day,
  exerciseAvailable: true,
  reviewedAt: null,
  masteredAt: null,
  evidence,
}

const entry = (n: number, realization: string | null = null) => ({
  ...evidence,
  lessonSlug: `lesson-${n}`,
  title: `Leçon ${n}`,
  completedAt: day,
  realization,
})

/** Reads of a lesson opened from the progress, its course included. */
const lessonReads = (lessonSlug: string) => {
  const path = `/paths/freecad/modules/discovery/lessons/${lessonSlug}`
  return {
    'GET /paths/freecad': { body: learning.course },
    [`GET ${path}`]: { body: { ...learning.lesson, slug: lessonSlug } },
    [`GET ${path}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`GET ${path}/completion`]: { body: { completedAt: day } },
    [`GET ${path}/exercise`]: { body: learning.exercise },
    [`GET ${path}/quiz`]: { body: null },
    [`GET ${path}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: learning.artifacts },
  }
}

/** A server of the progress of the learner, or of the administrator. */
function progressServer(overrides: Record<string, unknown> = {}) {
  return mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /me/rewards': { body: rewards },
    'GET /me/skills': { body: [skill] },
    'GET /me/learning-history': ({ url }: Sent) => {
      const page = Number(new URL(url).searchParams.get('page'))
      return {
        body:
          page === 1
            ? { entries: [entry(1, 'plaque.stl'), entry(2)], hasMore: true }
            : { entries: [entry(3)], hasMore: false },
      }
    },
    ...lessonReads('first-sketch'),
    ...lessonReads('lesson-1'),
    ...overrides,
  } as Parameters<typeof mockApi>[0])
}

async function openProgress() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(await screen.findByRole('button', { name: 'Progrès' }))
}

it(
  'shows the points, the badges earned and to come, and the skills',
  async () => {
    progressServer()
    await openProgress()
    expect(
      await screen.findByRole('header', { name: 'Mes badges et mes points' }),
    ).toBeOnTheScreen()
    expect(await screen.findByText('30 points')).toBeOnTheScreen()
    expect(screen.getByText('3 leçons terminées')).toBeOnTheScreen()
    expect(screen.getByText('1 badges sur 2')).toBeOnTheScreen()
    // The badge earned and, below, the first sketch badge of the skill,
    // shown once the skills are read: both, not the first one found.
    await waitFor(() =>
      expect(screen.getAllByText('Obtenu le 20 déc. 2026')).toHaveLength(2),
    )
    // A badge to come shows how far it is, in words and as a bar.
    expect(screen.getByText('3 / 5 leçons')).toBeOnTheScreen()
    expect(
      screen.getByRole('progressbar', { name: 'Sur ta lancée' }),
    ).toBeOnTheScreen()
    expect(screen.getByRole('tab', { name: 'Compétences' })).toBeSelected()

    // The skill tells its level and evidence, then opens its lesson.
    expect(
      await screen.findByRole('header', { name: 'Premiers pas dans Sketcher' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Pratique accompagnée')).toBeOnTheScreen()
    expect(screen.getByText('QCM réussi le 20 déc. 2026')).toBeOnTheScreen()
    expect(
      screen.getByText(/réalise seul l’esquisse FreeCAD/),
    ).toBeOnTheScreen()
    expect(screen.queryByText('Défi de maîtrise')).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Première esquisse' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Première esquisse' }),
    ).toBeOnTheScreen()
  },
  multiScreen,
)

it('shows the mastery challenge once the sketch is reviewed', async () => {
  progressServer({
    'GET /me/skills': {
      body: [
        {
          ...skill,
          level: 'MASTERY',
          reviewedAt: day,
          masteredAt: '2026-12-22T10:00:00.000Z',
        },
      ],
    },
  })
  await openProgress()
  expect(await screen.findByText('Défi de maîtrise')).toBeOnTheScreen()
  expect(screen.getByText('Validée le 20 déc. 2026')).toBeOnTheScreen()
  expect(screen.getByText('Maîtrise validée le 22 déc. 2026')).toBeOnTheScreen()
})

it('tells when there is no skill yet and retries a failed read', async () => {
  let attempts = 0
  progressServer({
    'GET /me/skills': () =>
      ++attempts === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : { body: [] },
    'GET /me/rewards': apiError('DATABASE_UNAVAILABLE', 503),
  })
  await openProgress()
  // Both reads failed, whichever answers first.
  await waitFor(() =>
    expect(screen.getAllByText('La base est indisponible.')).toHaveLength(2),
  )
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'Réessayer' })[1]!,
  )
  expect(
    await screen.findByText('Aucune compétence disponible pour le moment.'),
  ).toBeOnTheScreen()
})

it(
  'lists the history page by page and opens a lesson',
  async () => {
    const calls = progressServer()
    await openProgress()
    await fireEvent.press(
      await screen.findByRole('tab', { name: 'Historique' }),
    )
    expect(screen.getByRole('tab', { name: 'Historique' })).toBeSelected()
    const first = await screen.findByRole('link', { name: /^Leçon 1, / })
    expect(first).toHaveAccessibleName(
      /20 déc\. 2026.* · Réalisation : plaque\.stl$/,
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Page suivante' }))
    expect(
      await screen.findByRole('link', { name: /^Leçon 3, / }),
    ).toBeOnTheScreen()
    expect(screen.queryByRole('link', { name: /^Leçon 1, / })).toBeNull()

    // Back returns to the skills tab, as the browser does.
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    expect(
      await screen.findByRole('tab', { name: 'Compétences' }),
    ).toBeSelected()
    await fireEvent.press(screen.getByRole('tab', { name: 'Historique' }))
    await fireEvent.press(
      await screen.findByRole('link', { name: /^Leçon 1, / }),
    )
    expect(
      sentTo(calls, 'GET', '/paths/freecad/modules/discovery/lessons/lesson-1'),
    ).toHaveLength(1)
  },
  multiScreen,
)

it(
  'shows the last lesson completed at home and leads to the history',
  async () => {
    progressServer({
      'GET /paths': { body: learning.catalog },
    })
    await render(<App server={server} retry={false} />)
    expect(await screen.findByText('2 · Parcours publiés')).toBeOnTheScreen()
    expect(await screen.findByText('3 · Leçons terminées')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Leçon 1' }))
    expect(
      await screen.findByRole('header', { name: 'Parcours' }),
    ).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Accueil' }))
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Historique' }),
    )
    expect(
      await screen.findByRole('tab', { name: 'Historique' }),
    ).toBeSelected()
  },
  multiScreen,
)

it('tells an empty history', async () => {
  progressServer({
    'GET /me/learning-history': { body: { entries: [], hasMore: false } },
  })
  await render(<App server={server} retry={false} />)
  expect(
    await screen.findByText('Les leçons que tu termines apparaîtront ici.'),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Progrès' }))
  await fireEvent.press(await screen.findByRole('tab', { name: 'Historique' }))
  expect(
    await screen.findByText('Les leçons que tu termines apparaîtront ici.'),
  ).toBeOnTheScreen()
})

describe('practical reviews of the administrator', () => {
  const admin = { ...profile, role: 'PARENT', displayName: 'Papa' }
  const learner = {
    id: id(5),
    displayName: 'Louve',
    reviewedAt: null as string | null,
    masteredAt: null as string | null,
  }
  const reviews = '/skills/first-sketch/practical-reviews'

  function reviewServer(overrides: Record<string, unknown> = {}) {
    const state = { ...learner }
    const calls = progressServer({
      'GET /me': { body: admin },
      [`GET ${reviews}`]: () => ({ body: [state] }),
      [`POST ${reviews}/${learner.id}`]: ({ body }: Sent) => {
        const { stage } = body as { stage: string }
        if (stage === 'AUTONOMY') state.reviewedAt = day
        else state.masteredAt = '2026-12-22T10:00:00.000Z'
        return {
          body: { reviewedAt: state.reviewedAt, masteredAt: state.masteredAt },
        }
      },
      ...overrides,
    })
    return calls
  }

  it(
    'confirms the autonomy, then the mastery, of a learner',
    async () => {
      const calls = reviewServer()
      await openProgress()
      expect(
        await screen.findByRole('header', { name: 'Valider les esquisses' }),
      ).toBeOnTheScreen()
      // The administrator is not reviewed.
      expect(screen.queryByText('Validation de l’esquisse')).toBeNull()
      const approve = await screen.findByRole('button', {
        name: 'Valider l’autonomie',
      })
      expect(approve).toBeDisabled()
      await fireEvent.press(
        screen.getByRole('checkbox', { name: /J’ai vu cette personne/ }),
      )
      await fireEvent.press(approve)
      expect(
        await screen.findByText('Validée le 20 déc. 2026'),
      ).toBeOnTheScreen()
      expect(
        sentTo(calls, 'POST', `${reviews}/${learner.id}`)[0]!.body,
      ).toEqual({ observed: true, stage: 'AUTONOMY' })
      // The mastery starts unticked.
      const mastery = screen.getByRole('checkbox', { name: /J’ai observé/ })
      expect(mastery).not.toBeChecked()
      await fireEvent.press(mastery)
      await fireEvent.press(
        screen.getByRole('button', { name: 'Valider la maîtrise' }),
      )
      expect(
        await screen.findByText('Maîtrise validée le 22 déc. 2026'),
      ).toBeOnTheScreen()
      expect(sentTo(calls, `GET`, reviews)).toHaveLength(1)
    },
    multiScreen,
  )

  it('tells a failed confirmation and an empty list', async () => {
    reviewServer({
      [`POST ${reviews}/${learner.id}`]: apiError('DATABASE_UNAVAILABLE', 503),
    })
    await openProgress()
    await fireEvent.press(
      await screen.findByRole('checkbox', { name: /J’ai vu cette personne/ }),
    )
    await fireEvent.press(
      screen.getByRole('button', { name: 'Valider l’autonomie' }),
    )
    expect(
      await screen.findByText('La base est indisponible.'),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('button', { name: 'Valider l’autonomie' }),
    ).toBeEnabled()
  })

  it('tells when no learner awaits a review', async () => {
    reviewServer({ [`GET ${reviews}`]: { body: [] } })
    await openProgress()
    expect(
      await screen.findByText(
        'Aucun compte apprenant n’a encore terminé la leçon et réussi le QCM.',
      ),
    ).toBeOnTheScreen()
  })
})
