// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReadingBookmark } from './ReadingBookmark'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { lessonApi, savedBookmark } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const props = {
  userId: learner.id,
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
  stepTitles: ['Ouvrir Sketcher', 'Tracer le rectangle', 'Coter'],
  contentLanguage: 'fr',
}

const stepSelect = () =>
  screen.findByRole<HTMLSelectElement>('combobox', { name: 'Étape' })

it('saves the first step when no bookmark exists yet', async () => {
  const api = mockApi({
    [`GET ${lessonApi}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`POST ${lessonApi}/bookmark`]: ({ body }) => savedBookmark(body),
  })
  const { client } = await renderWithProviders(<ReadingBookmark {...props} />)
  client.setQueryData(['learning-progress', learner.id], { courses: [] })
  client.setQueryData(['learning-resume', learner.id, 'fr'], { resume: null })
  expect(screen.getByRole('status').textContent).toBe(
    'Chargement de ta progression…',
  )
  const select = await stepSelect()
  expect(select.value).toBe('1')
  expect(screen.queryByRole('link', { name: /Reprendre/ })).toBeNull()

  await userEvent.click(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Repère enregistré.',
  )
  expect(api.calls.at(-1)?.body).toEqual({ step: 1 })
  // The catalog progress and the resume card are fetched again.
  for (const key of [
    ['learning-progress', learner.id],
    ['learning-resume', learner.id, 'fr'],
  ])
    expect(client.getQueryState(key)?.isInvalidated).toBe(true)
  expect(
    screen
      .getByRole('link', { name: 'Reprendre à l’étape 1' })
      .getAttribute('href'),
  ).toBe('#lesson-step-1')
  expect(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  ).toHaveProperty('disabled', true)
})

it('resumes a saved step and moves the bookmark further', async () => {
  const saved = deferred<void>()
  const api = mockApi({
    [`GET ${lessonApi}/bookmark`]: { body: { step: 2, furthestStep: 2 } },
    [`POST ${lessonApi}/bookmark`]: async ({ body }) => {
      await saved.promise
      return savedBookmark(body)
    },
  })
  await renderWithProviders(<ReadingBookmark {...props} />)
  const select = await stepSelect()
  expect(select.value).toBe('2')
  expect(select.querySelector('option')?.getAttribute('lang')).toBe('fr')
  expect(
    screen.getByRole('link', { name: 'Reprendre à l’étape 2' }),
  ).toBeTruthy()
  const save = screen.getByRole('button', { name: 'Enregistrer le repère' })
  expect(save).toHaveProperty('disabled', true)

  await userEvent.selectOptions(select, 'Coter')
  expect(save).toHaveProperty('disabled', false)
  await userEvent.click(save)
  expect(
    screen.getByRole('button', { name: 'Enregistrement…' }),
  ).toHaveProperty('disabled', true)
  expect(select).toHaveProperty('disabled', true)
  saved.resolve()

  expect(
    await screen.findByRole('link', { name: 'Reprendre à l’étape 3' }),
  ).toBeTruthy()
  expect(api.calls.at(-1)?.body).toEqual({ step: 3 })
})

it('ignores a bookmark beyond the current lesson steps', async () => {
  mockApi({
    [`GET ${lessonApi}/bookmark`]: { body: { step: 5, furthestStep: 5 } },
  })
  await renderWithProviders(<ReadingBookmark {...props} />)
  expect((await stepSelect()).value).toBe('1')
  expect(screen.queryByRole('link', { name: /Reprendre/ })).toBeNull()
  expect(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  ).toHaveProperty('disabled', false)
})

it('resends the chosen step after a failed save', async () => {
  let attempts = 0
  const api = mockApi({
    [`GET ${lessonApi}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`POST ${lessonApi}/bookmark`]: ({ body }) =>
      ++attempts === 1 ? apiError('INVALID_REQUEST', 400) : savedBookmark(body),
  })
  await renderWithProviders(<ReadingBookmark {...props} />)
  await userEvent.selectOptions(await stepSelect(), 'Tracer le rectangle')
  await userEvent.click(
    screen.getByRole('button', { name: 'Enregistrer le repère' }),
  )
  expect(await screen.findByText('La demande est invalide.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('link', { name: 'Reprendre à l’étape 2' }),
  ).toBeTruthy()
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([{ step: 2 }, { step: 2 }])
})

it('reloads the bookmark after a failure', async () => {
  let attempts = 0
  mockApi({
    [`GET ${lessonApi}/bookmark`]: () =>
      ++attempts === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: { step: 3, furthestStep: 3 } },
  })
  await renderWithProviders(<ReadingBookmark {...props} />)
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByRole('link', { name: 'Reprendre à l’étape 3' }),
  ).toBeTruthy()
})
