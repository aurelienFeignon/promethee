// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { ProgressPage } from './ProgressPage'
import { learner, mockApi, renderWithProviders } from '../../test/render'
import { historyEntry, rewards } from '../../test/curriculum-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderProgress(route: string) {
  return renderWithProviders(
    <Routes>
      {(['skills', 'history'] as const).map((view) => (
        <Route
          key={view}
          path={view === 'skills' ? '/progress' : '/progress/history'}
          element={
            <ProgressPage userId={learner.id} canReview={false} view={view} />
          }
        />
      ))}
    </Routes>,
    { route, path: '*' },
  )
}

it('groups skills and history under one heading, one tab each', async () => {
  mockApi({
    'GET /me/rewards': { body: rewards() },
    'GET /me/skills': { body: [] },
    'GET /me/learning-history': {
      body: { entries: [historyEntry()], hasMore: false },
    },
  })
  await renderProgress('/progress')
  expect(
    screen.getByRole('heading', { level: 1, name: 'Progrès' }),
  ).toBeTruthy()
  const tabs = screen.getByRole('tablist', { name: 'Vues de mes progrès' })
  const skills = within(tabs).getByRole('tab', { name: 'Compétences' })
  const history = within(tabs).getByRole('tab', { name: 'Historique' })
  expect(skills.getAttribute('aria-selected')).toBe('true')
  expect(history.getAttribute('aria-selected')).toBe('false')
  expect(skills.getAttribute('href')).toBe('/progress')
  expect(history.getAttribute('href')).toBe('/progress/history')

  const panel = screen.getByRole('tabpanel', { name: 'Compétences' })
  expect(skills.getAttribute('aria-controls')).toBe(panel.id)
  expect(
    await within(panel).findByText(
      'Aucune compétence disponible pour le moment.',
    ),
  ).toBeTruthy()

  // Each tab has its own address, so the browser history follows the tabs.
  await userEvent.click(history)
  const historyPanel = screen.getByRole('tabpanel', { name: 'Historique' })
  expect(
    await within(historyPanel).findByRole('link', {
      name: /Première esquisse/,
    }),
  ).toBeTruthy()
  expect(history.getAttribute('aria-selected')).toBe('true')
  expect(document.activeElement).toBe(history)
})
