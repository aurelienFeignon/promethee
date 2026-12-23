// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PracticalReviewPanel } from './PracticalReviewPanel'
import { admin, mockApi, renderWithProviders } from '../../test/render'
import { apiError, deferred } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const day = (iso: string) =>
  new Intl.DateTimeFormat('fr', { dateStyle: 'medium' }).format(new Date(iso))
const reviewedAt = '2026-12-05T10:00:00.000Z'
const masteredAt = '2026-12-08T10:00:00.000Z'
const louve = {
  id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f001',
  displayName: 'Louve',
  reviewedAt: null,
  masteredAt: null,
}
const reviews = '/skills/first-sketch/practical-reviews'

const candidate = (name: string) =>
  screen.getByRole('heading', { level: 3, name }).parentElement as HTMLElement

it('validates autonomy then mastery after the admin attests each step', async () => {
  const saved = deferred<void>()
  const api = mockApi({
    [`GET ${reviews}`]: { body: [louve] },
    [`POST ${reviews}/${louve.id}`]: async ({ body }) => {
      const { stage } = body as { stage: string }
      if (stage === 'AUTONOMY') await saved.promise
      return {
        body: {
          reviewedAt,
          masteredAt: stage === 'MASTERY' ? masteredAt : null,
        },
      }
    },
  })
  await renderWithProviders(<PracticalReviewPanel userId={admin.id} />)
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement des validations…',
  )
  await screen.findByRole('heading', { level: 3, name: 'Louve' })

  const approve = within(candidate('Louve')).getByRole('button', {
    name: 'Valider l’autonomie',
  })
  expect(approve).toHaveProperty('disabled', true)
  await userEvent.click(
    within(candidate('Louve')).getByRole('checkbox', {
      name: /J’ai vu cette personne créer seule/,
    }),
  )
  await userEvent.click(approve)
  expect(
    screen.getByRole('button', { name: 'Validation en cours…' }),
  ).toHaveProperty('disabled', true)
  expect(screen.getByRole('checkbox')).toHaveProperty('disabled', true)
  saved.resolve()

  expect(await screen.findByText(`Validée le ${day(reviewedAt)}`)).toBeTruthy()
  // A fresh, unchecked attestation is now asked for the mastery stage.
  const mastery = screen.getByRole('checkbox', {
    name: /J’ai observé le rectangle centré/,
  })
  expect(mastery).toHaveProperty('checked', false)
  await userEvent.click(mastery)
  await userEvent.click(
    screen.getByRole('button', { name: 'Valider la maîtrise' }),
  )
  expect(
    await screen.findByText(`Maîtrise validée le ${day(masteredAt)}`),
  ).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(
    api.calls
      .filter(({ method }) => method === 'POST')
      .map(({ path, body }) => [path, body]),
  ).toEqual([
    [`${reviews}/${louve.id}`, { observed: true, stage: 'AUTONOMY' }],
    [`${reviews}/${louve.id}`, { observed: true, stage: 'MASTERY' }],
  ])
})

it('lists reviewed and mastered learners with their dates', async () => {
  mockApi({
    [`GET ${reviews}`]: {
      body: [
        { ...louve, reviewedAt },
        {
          ...louve,
          id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f003',
          displayName: 'Renard',
          reviewedAt,
          masteredAt,
        },
      ],
    },
  })
  await renderWithProviders(<PracticalReviewPanel userId={admin.id} />)
  await screen.findByRole('heading', { level: 3, name: 'Louve' })
  expect(
    within(candidate('Louve')).getByRole('button', {
      name: 'Valider la maîtrise',
    }),
  ).toBeTruthy()
  const renard = candidate('Renard')
  expect(
    within(renard).getByText(`Maîtrise validée le ${day(masteredAt)}`),
  ).toBeTruthy()
  expect(within(renard).queryByRole('button')).toBeNull()
})

it('retries a failed validation', async () => {
  let attempts = 0
  mockApi({
    [`GET ${reviews}`]: { body: [louve] },
    [`POST ${reviews}/${louve.id}`]: () =>
      ++attempts === 1
        ? apiError('FORBIDDEN', 403)
        : { body: { reviewedAt, masteredAt: null } },
  })
  await renderWithProviders(<PracticalReviewPanel userId={admin.id} />)
  await userEvent.click(await screen.findByRole('checkbox'))
  await userEvent.click(
    screen.getByRole('button', { name: 'Valider l’autonomie' }),
  )
  expect(await screen.findByText('Cet accès est refusé.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText(`Validée le ${day(reviewedAt)}`)).toBeTruthy()
  expect(attempts).toBe(2)
})

it('does not resend a failed validation once the attestation is unchecked', async () => {
  const api = mockApi({
    [`GET ${reviews}`]: { body: [louve] },
    [`POST ${reviews}/${louve.id}`]: apiError('INTERNAL_ERROR'),
  })
  await renderWithProviders(<PracticalReviewPanel userId={admin.id} />)
  const attestation = await screen.findByRole('checkbox')
  await userEvent.click(attestation)
  await userEvent.click(
    screen.getByRole('button', { name: 'Valider l’autonomie' }),
  )
  await screen.findByText('Une erreur est survenue.')
  await userEvent.click(attestation)
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1)
})

it('says when nobody awaits a review and reloads after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${reviews}`]: () =>
      ++attempts === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : { body: [] },
  })
  await renderWithProviders(<PracticalReviewPanel userId={admin.id} />)
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText(
      'Aucun compte apprenant n’a encore terminé la leçon et réussi le QCM.',
    ),
  ).toBeTruthy()
})
