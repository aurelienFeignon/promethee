// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PlanProposal, PlanStep } from '@promethee/api-client'
import { PlanProposals } from './PlanProposals'
import { ProjectBoard } from './ProjectBoard'
import {
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { task, uuid } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const projectId = uuid(300)
const proposalsPath = `/projects/${projectId}/proposals`
const proposalId = uuid(301)
const decisionPath = `${proposalsPath}/${proposalId}/decision`
const lesson = {
  courseSlug: 'atelier',
  moduleSlug: 'soudure',
  lessonSlug: 'premier-point',
  title: 'Premier point de soudure',
  completed: false,
}

const step = (suffix: number, overrides: Partial<PlanStep>): PlanStep => ({
  id: uuid(suffix),
  title: `Étape ${suffix}`,
  description: null,
  phase: null,
  position: suffix,
  mode: 'SOLO',
  hazard: null,
  lesson: null,
  adultRequired: false,
  ...overrides,
})

const proposal = (steps: PlanStep[]): PlanProposal => ({
  id: proposalId,
  projectId,
  author: 'Léa',
  createdAt: '2026-12-24T10:00:00.000Z',
  steps,
})

const steps = [
  step(310, { title: 'Dessiner le boîtier', phase: 'Préparer' }),
  step(311, {
    title: 'Souder les fils',
    mode: 'WITH_ADULT',
    adultRequired: true,
    lesson,
  }),
  step(312, {
    title: 'Brancher sur le secteur',
    description: 'Texte caché d’une étape refusée.',
    mode: 'WITH_ADULT',
    hazard: 'mains-voltage',
    adultRequired: true,
  }),
]

const renderCard = () =>
  renderWithProviders(
    <PlanProposals userId={learner.id} projectId={projectId} />,
  )

it('shows nothing while no proposal waits', async () => {
  const api = mockApi({ [`GET ${proposalsPath}`]: { body: { proposals: [] } } })
  const { container } = await renderCard()
  await vi.waitFor(() => expect(api.calls).toHaveLength(1))
  expect(container.textContent).toBe('')
})

it('ticks nothing at first, refuses a hazard and asks the parent code for a step with the adult', async () => {
  let decided = false
  const api = mockApi({
    [`GET ${proposalsPath}`]: () => ({
      body: { proposals: decided ? [] : [proposal(steps)] },
    }),
    [`POST ${decisionPath}`]: () => {
      decided = true
      return { body: { created: [task(320, { title: 'Souder les fils' })] } }
    },
  })
  await renderCard()
  const region = within(
    await screen.findByRole('region', { name: 'À valider' }),
  )
  const boxes = region.getAllByRole('checkbox')
  expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([
    false,
    false,
    false,
  ])
  // A step the workshop refuses cannot be ticked.
  expect(
    region.getByRole('checkbox', {
      name: 'Ajouter « Brancher sur le secteur »',
    }),
  ).toHaveProperty('disabled', true)
  expect(
    region.getByText(
      'Refusée par l’atelier : plus de 24 V, prise de courant ou secteur (230 V).',
    ),
  ).toBeTruthy()
  // A refused step keeps its description out of sight.
  expect(region.queryByText('Texte caché d’une étape refusée.')).toBeNull()
  expect(region.getByText('Je fais seul')).toBeTruthy()
  expect(
    region.getAllByText('Avec un adulte à côté, du début à la fin'),
  ).toHaveLength(2)
  expect(
    region
      .getByRole('link', {
        name: 'Apprendre d’abord : Premier point de soudure',
      })
      .getAttribute('href'),
  ).toBe('/paths/atelier/modules/soudure/lessons/premier-point')
  const validate = region.getByRole('button', { name: 'Valider ma sélection' })
  expect(validate).toHaveProperty('disabled', true)
  await userEvent.click(
    region.getByRole('checkbox', { name: 'Ajouter « Souder les fils »' }),
  )
  // The code of the adult is asked for, never kept.
  const code = region.getByLabelText(/Code parent/)
  expect(validate).toHaveProperty('disabled', true)
  await userEvent.type(code, '123456')
  await userEvent.click(validate)
  expect(await screen.findByText('1 tâche ajoutée au projet.')).toBeTruthy()
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    steps: [
      { id: uuid(310), accept: false },
      { id: uuid(311), accept: true },
      { id: uuid(312), accept: false },
    ],
    parentCode: '123456',
  })
  expect(screen.queryByRole('checkbox')).toBeNull()
})

it('sends the parent code only with a ticked step that needs the adult', async () => {
  const api = mockApi({
    [`GET ${proposalsPath}`]: { body: { proposals: [proposal(steps)] } },
    [`POST ${decisionPath}`]: { body: { created: [] } },
  })
  await renderCard()
  const region = within(
    await screen.findByRole('region', { name: 'À valider' }),
  )
  const adult = region.getByRole('checkbox', {
    name: 'Ajouter « Souder les fils »',
  })
  await userEvent.click(adult)
  await userEvent.type(region.getByLabelText(/Code parent/), '123456')
  // Unticked, the step takes the code away with its field.
  await userEvent.click(adult)
  expect(region.queryByLabelText(/Code parent/)).toBeNull()
  await userEvent.click(adult)
  expect(region.getByLabelText(/Code parent/)).toHaveProperty('value', '')
  await userEvent.type(region.getByLabelText(/Code parent/), '123456')
  // Dismissing needs no code: none is sent.
  await userEvent.click(
    region.getByRole('button', { name: 'Écarter la proposition' }),
  )
  await vi.waitFor(() =>
    expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1),
  )
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    steps: [
      { id: uuid(310), accept: false },
      { id: uuid(311), accept: false },
      { id: uuid(312), accept: false },
    ],
  })
})

it('tells a board that moved (409), then lets the proposal be dismissed', async () => {
  let attempt = 0
  const api = mockApi({
    [`GET ${proposalsPath}`]: () => ({
      body: { proposals: attempt > 1 ? [] : [proposal(steps.slice(0, 1))] },
    }),
    [`POST ${decisionPath}`]: () =>
      ++attempt === 1 ? apiError('CONFLICT', 409) : { body: { created: [] } },
  })
  await renderCard()
  const region = within(
    await screen.findByRole('region', { name: 'À valider' }),
  )
  await userEvent.click(region.getByRole('checkbox'))
  await userEvent.click(
    region.getByRole('button', { name: 'Valider ma sélection' }),
  )
  expect(
    await region.findByText(/Le projet a changé depuis cette proposition/),
  ).toBeTruthy()
  // The card is read again: it changed meanwhile.
  await vi.waitFor(() =>
    expect(api.calls.filter(({ method }) => method === 'GET')).toHaveLength(2),
  )
  expect(
    region.getByRole('button', { name: 'Valider ma sélection' }),
  ).toHaveProperty('disabled', true)
  await userEvent.click(
    region.getByRole('button', { name: 'Écarter la proposition' }),
  )
  expect(
    await screen.findByText('Proposition écartée : aucune tâche ajoutée.'),
  ).toBeTruthy()
  expect(
    api.calls.filter(({ method }) => method === 'POST').at(-1)?.body,
  ).toEqual({ steps: [{ id: uuid(310), accept: false }] })
})

it('tells the refusal of the API, retries it, and retries the list', async () => {
  let posts = 0
  mockApi({
    [`GET ${proposalsPath}`]: { body: { proposals: [proposal(steps)] } },
    [`POST ${decisionPath}`]: () => {
      posts++
      return apiError('ADULT_REQUIRED', 403)
    },
  })
  await renderCard()
  const region = within(
    await screen.findByRole('region', { name: 'À valider' }),
  )
  const draw = region.getByRole('checkbox', {
    name: 'Ajouter « Dessiner le boîtier »',
  })
  // Ticked then unticked: nothing to validate.
  await userEvent.click(draw)
  await userEvent.click(draw)
  expect(
    region.getByRole('button', { name: 'Valider ma sélection' }),
  ).toHaveProperty('disabled', true)
  await userEvent.click(draw)
  await userEvent.click(
    region.getByRole('button', { name: 'Valider ma sélection' }),
  )
  expect(
    await region.findByText(
      'Ton adulte doit taper son code parent pour ajouter ces étapes avec toi.',
    ),
  ).toBeTruthy()
  await userEvent.click(region.getByRole('button', { name: 'Réessayer' }))
  await vi.waitFor(() => expect(posts).toBe(2))
  cleanup()
  let lists = 0
  mockApi({
    [`GET ${proposalsPath}`]: () =>
      ++lists === 1
        ? apiError('FORBIDDEN', 403)
        : { body: { proposals: [proposal(steps)] } },
  })
  await renderCard()
  expect(await screen.findByText('Cet accès est refusé.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('checkbox', {
      name: 'Ajouter « Dessiner le boîtier »',
    }),
  ).toBeTruthy()
})

it('shows the mode, the phase and « Apprendre d’abord » on a task of the board', async () => {
  mockApi({
    [`GET /projects/${projectId}/tasks`]: {
      body: {
        tasks: [
          task(330, {
            title: 'Souder les fils',
            mode: 'WITH_ADULT',
            phase: 'Fabriquer',
            description: 'Deux fils sur la LED.',
            lesson,
          }),
          task(331, {
            title: 'Dessiner',
            mode: 'SOLO',
            lesson: { ...lesson, completed: true },
          }),
          task(332, { title: 'Ancienne tâche' }),
          task(333, {
            title: 'Changer la prise',
            mode: 'WITH_ADULT',
            hazard: 'mains-voltage',
          }),
        ],
        assignees: [],
      },
    },
  })
  await renderWithProviders(
    <ProjectBoard userId={learner.id} projectId={projectId} />,
  )
  const solder = within(
    await screen.findByRole('region', { name: 'Souder les fils' }),
  )
  expect(
    solder.getByText('Avec un adulte à côté, du début à la fin'),
  ).toBeTruthy()
  expect(solder.getByText('Phase : Fabriquer')).toBeTruthy()
  expect(solder.getByText('Deux fils sur la LED.')).toBeTruthy()
  expect(
    solder.getByRole('link', {
      name: 'Apprendre d’abord : Premier point de soudure',
    }),
  ).toBeTruthy()
  const draw = within(screen.getByRole('region', { name: 'Dessiner' }))
  expect(draw.getByText('Je fais seul')).toBeTruthy()
  expect(
    draw.getByRole('link', { name: 'Leçon liée : Premier point de soudure' }),
  ).toBeTruthy()
  // The stop rule comes with a step with the adult and without a lesson.
  expect(solder.queryByText(/Avant de commencer, ton adulte/)).toBeNull()
  const plug = within(screen.getByRole('region', { name: 'Changer la prise' }))
  expect(
    plug.getByText(
      'Geste réservé à l’adulte : plus de 24 V, prise de courant ou secteur (230 V). L’enfant ne le fait pas.',
    ),
  ).toBeTruthy()
  expect(plug.getByText(/Avant de commencer, ton adulte/)).toBeTruthy()
  // A step done alone has its own stop rule.
  expect(draw.getByText(/tu arrêtes et tu appelles ton adulte/)).toBeTruthy()
  // A task from before T6 shows none of it.
  const old = within(screen.getByRole('region', { name: 'Ancienne tâche' }))
  expect(old.queryByRole('link')).toBeNull()
  expect(old.queryByText('Je fais seul')).toBeNull()
})
