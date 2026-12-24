// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResumeCard } from './ResumeCard'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { lessonApi, resumeBody } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const card = (name = 'Reprendre mon apprentissage') =>
  screen.getByRole('region', { name })

describe('ResumeCard', () => {
  it('resumes the bookmarked step in the player', async () => {
    const reply = deferred<{ body: unknown }>()
    mockApi({ 'GET /me/resume': () => reply.promise })
    await renderWithProviders(<ResumeCard userId={learner.id} />)
    expect(within(card()).getByRole('status').textContent).toBe(
      'Recherche de ta prochaine leçon…',
    )
    reply.resolve({ body: resumeBody(2) })

    const title = await within(card()).findByRole('heading', {
      level: 3,
      name: 'Première esquisse',
    })
    expect(title.getAttribute('lang')).toBe('fr')
    expect(within(card()).getByText('FreeCAD').getAttribute('lang')).toBe('fr')
    expect(card().textContent).toContain('FreeCAD · Découvrir Sketcher')
    expect(card().textContent).toContain('20 minutes')
    expect(
      within(card())
        .getByRole('progressbar', { name: 'Étape 2 sur 4' })
        .getAttribute('aria-valuenow'),
    ).toBe('50')
    expect(
      within(card())
        .getByRole('link', { name: 'Reprendre la leçon' })
        .getAttribute('href'),
    ).toBe(`${lessonApi}/play`)
  })

  it('starts the next lesson without a step bar', async () => {
    mockApi({ 'GET /me/resume': { body: resumeBody(null) } })
    await renderWithProviders(<ResumeCard userId={learner.id} />, {
      language: 'en',
    })
    const english = () => card('Pick up where you left off')
    const start = await within(english()).findByRole('link', {
      name: 'Start the lesson',
    })
    expect(start.getAttribute('href')).toBe(`${lessonApi}/play`)
    expect(english().textContent).toContain('Next lesson')
    expect(within(english()).queryByRole('progressbar')).toBeNull()
  })

  it('invites to choose a path when nothing is left to resume', async () => {
    mockApi({ 'GET /me/resume': { body: { resume: null } } })
    await renderWithProviders(<ResumeCard userId={learner.id} />)
    expect(
      await within(card()).findByText(/Rien à reprendre pour l’instant/),
    ).toBeTruthy()
    expect(
      within(card())
        .getByRole('link', { name: 'Choisir un parcours' })
        .getAttribute('href'),
    ).toBe('/paths')
    expect(within(card()).queryByRole('heading', { level: 3 })).toBeNull()
  })

  it('reports a failure and retries', async () => {
    let attempts = 0
    mockApi({
      'GET /me/resume': () =>
        ++attempts === 1
          ? apiError('DATABASE_UNAVAILABLE', 503)
          : { body: resumeBody(1) },
    })
    await renderWithProviders(<ResumeCard userId={learner.id} />)
    expect(
      await within(card()).findByText('La base est indisponible.'),
    ).toBeTruthy()
    await userEvent.click(
      within(card()).getByRole('button', { name: 'Réessayer' }),
    )
    expect(
      await within(card()).findByRole('progressbar', { name: 'Étape 1 sur 4' }),
    ).toBeTruthy()
  })
})
