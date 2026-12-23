// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SkillsPage } from './SkillsPage'
import { RewardsPanel } from './RewardsPanel'
import {
  admin,
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { completedAt, rewards } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const day = (iso: string) =>
  new Intl.DateTimeFormat('fr', { dateStyle: 'medium' }).format(new Date(iso))
const passedAt = '2026-12-03T10:00:00.000Z'
const reviewedAt = '2026-12-05T10:00:00.000Z'
const masteredAt = '2026-12-08T10:00:00.000Z'

function skill(overrides: Record<string, unknown> = {}) {
  return {
    skill: 'freecad-first-sketch',
    level: 'NOT_STARTED',
    badge: 'first-sketch',
    earnedAt: null,
    exercisePassedAt: null,
    exerciseAvailable: true,
    reviewedAt: null,
    masteredAt: null,
    evidence: {
      courseSlug: 'freecad',
      moduleSlug: 'discovery',
      lessonSlug: 'first-sketch',
      title: 'Première esquisse',
      locale: 'fr',
    },
    ...overrides,
  }
}

describe('SkillsPage', () => {
  it('shows a learner every criterion still to reach', async () => {
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': { body: [skill()] },
    })
    await renderWithProviders(
      <SkillsPage userId={learner.id} canReview={false} />,
    )
    expect(
      screen.getByRole('heading', { level: 1, name: 'Compétences' }),
    ).toBeTruthy()
    const panel = await screen.findByRole('region', {
      name: 'Premiers pas dans Sketcher',
    })
    expect(within(panel).getByText('À découvrir')).toBeTruthy()
    expect(
      within(panel).getByText(
        'Termine la première leçon FreeCAD pour obtenir ce badge.',
      ),
    ).toBeTruthy()
    expect(
      within(panel).getByRole('heading', { name: 'QCM FreeCAD' }),
    ).toBeTruthy()
    expect(within(panel).getByText(/réponds correctement au QCM/)).toBeTruthy()
    expect(
      within(panel).getByRole('heading', { name: 'Validation de l’esquisse' }),
    ).toBeTruthy()
    expect(within(panel).getByText(/réalise seul l’esquisse/)).toBeTruthy()
    expect(
      within(panel).queryByRole('heading', { name: 'Défi de maîtrise' }),
    ).toBeNull()
    const evidence = within(panel).getByRole('link', {
      name: 'Première esquisse',
    })
    expect(evidence.getAttribute('href')).toBe(
      '/paths/freecad/modules/discovery/lessons/first-sketch',
    )
    expect(evidence.getAttribute('lang')).toBe('fr')
    expect(
      screen.queryByRole('region', { name: 'Valider les esquisses' }),
    ).toBeNull()
  })

  it('dates each milestone a learner has reached', async () => {
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': {
        body: [
          skill({
            level: 'MASTERY',
            earnedAt: completedAt,
            exercisePassedAt: passedAt,
            reviewedAt,
            masteredAt,
          }),
        ],
      },
    })
    await renderWithProviders(
      <SkillsPage userId={learner.id} canReview={false} />,
    )
    const panel = await screen.findByRole('region', {
      name: 'Premiers pas dans Sketcher',
    })
    expect(within(panel).getByText('Maîtrise')).toBeTruthy()
    expect(
      within(panel).getByText(`Obtenu le ${day(completedAt)}`),
    ).toBeTruthy()
    expect(
      within(panel).getByText(`QCM réussi le ${day(passedAt)}`),
    ).toBeTruthy()
    expect(
      within(panel).getByText(`Validée le ${day(reviewedAt)}`),
    ).toBeTruthy()
    expect(
      within(panel).getByRole('heading', { name: 'Défi de maîtrise' }),
    ).toBeTruthy()
    const mastered = within(panel).getByText(
      `Maîtrise validée le ${day(masteredAt)}`,
    )
    expect(mastered.getAttribute('dateTime')).toBe(masteredAt)
  })

  it('shows the mastery challenge before it is validated', async () => {
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': {
        body: [
          skill({ level: 'AUTONOMY', reviewedAt, exerciseAvailable: false }),
        ],
      },
    })
    await renderWithProviders(
      <SkillsPage userId={learner.id} canReview={false} />,
    )
    const panel = await screen.findByRole('region', {
      name: 'Premiers pas dans Sketcher',
    })
    expect(
      within(panel).getByText(/crée un rectangle de 60 × 35 mm/),
    ).toBeTruthy()
    expect(within(panel).queryByText(/Maîtrise validée/)).toBeNull()
    expect(
      within(panel).queryByRole('heading', { name: 'QCM FreeCAD' }),
    ).toBeNull()
  })

  it('lets an admin review learners instead of showing practical evidence', async () => {
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': { body: [skill({ reviewedAt })] },
      'GET /skills/first-sketch/practical-reviews': { body: [] },
    })
    await renderWithProviders(<SkillsPage userId={admin.id} canReview />)
    const panel = await screen.findByRole('region', {
      name: 'Premiers pas dans Sketcher',
    })
    expect(
      within(panel).queryByRole('heading', {
        name: 'Validation de l’esquisse',
      }),
    ).toBeNull()
    expect(
      within(panel).queryByRole('heading', { name: 'Défi de maîtrise' }),
    ).toBeNull()
    expect(
      screen.getByRole('region', { name: 'Valider les esquisses' }),
    ).toBeTruthy()
  })

  it('says when no skill is available', async () => {
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': { body: [] },
    })
    await renderWithProviders(
      <SkillsPage userId={learner.id} canReview={false} />,
    )
    expect(
      await screen.findByText('Aucune compétence disponible pour le moment.'),
    ).toBeTruthy()
  })

  it('reloads skills after a failure', async () => {
    let attempts = 0
    mockApi({
      'GET /me/rewards': { body: rewards() },
      'GET /me/skills': () =>
        ++attempts === 1 ? apiError('INTERNAL_ERROR') : { body: [skill()] },
    })
    await renderWithProviders(
      <SkillsPage userId={learner.id} canReview={false} />,
    )
    expect(screen.getByText('Chargement des compétences…')).toBeTruthy()
    expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(
      await screen.findByRole('region', { name: 'Premiers pas dans Sketcher' }),
    ).toBeTruthy()
  })
})

describe('RewardsPanel', () => {
  it('sums up points and shows progress towards each badge', async () => {
    mockApi({
      'GET /me/rewards': {
        body: {
          lessons: 1,
          points: 10,
          badges: [
            { id: 'first-lesson', current: 1, goal: 1, earnedAt: completedAt },
            { id: 'five-lessons', current: 1, goal: 5, earnedAt: null },
          ],
        },
      },
    })
    await renderWithProviders(<RewardsPanel userId={learner.id} />)
    expect(screen.getByRole('status').textContent).toBe(
      'Chargement des récompenses…',
    )
    const panel = screen.getByRole('region', {
      name: 'Mes badges et mes points',
    })
    expect(await within(panel).findByText('10 points')).toBeTruthy()
    expect(within(panel).getByText('1 leçon terminée')).toBeTruthy()
    expect(within(panel).getByText('1 badges sur 2')).toBeTruthy()

    const [earned, pending] = within(panel).getAllByRole('listitem')
    expect(
      within(earned!).getByRole('heading', { name: 'Premier pas' }),
    ).toBeTruthy()
    expect(
      within(earned!).getByText(`Obtenu le ${day(completedAt)}`),
    ).toBeTruthy()
    expect(within(earned!).queryByRole('progressbar')).toBeNull()

    const progress = within(pending!).getByRole('progressbar', {
      name: 'Sur ta lancée',
    })
    expect(progress.getAttribute('aria-valuenow')).toBe('20')
    expect(within(pending!).getByText('1 / 5 leçons')).toBeTruthy()
    expect(within(pending!).getByText('Termine 5 leçons.')).toBeTruthy()
  })

  it('reloads rewards after a failure, in English', async () => {
    let attempts = 0
    mockApi({
      'GET /me/rewards': () =>
        ++attempts === 1
          ? apiError('NETWORK_ERROR', 503)
          : { body: { lessons: 0, points: 0, badges: [] } },
    })
    await renderWithProviders(<RewardsPanel userId={learner.id} />, {
      language: 'en',
    })
    await userEvent.click(
      await screen.findByRole('button', { name: 'Try again' }),
    )
    expect(await screen.findByText('0 points')).toBeTruthy()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})
