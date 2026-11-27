// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ThemeProvider } from '@mui/material/styles'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import { createI18n } from '@promethee/i18n'
import App from './App'
import { theme } from './theme'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('announces loading and renders a validated API response', async () => {
  let respond!: (response: Response) => void
  vi.stubGlobal(
    'fetch',
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          respond = resolve
        }),
    ),
  )
  const i18n = await createI18n()
  render(
    <I18nextProvider i18n={i18n}>
      <ThemeProvider theme={theme} defaultMode="dark">
        <QueryClientProvider client={new QueryClient()}>
          <App />
        </QueryClientProvider>
      </ThemeProvider>
    </I18nextProvider>,
  )
  expect(screen.getByText('Connexion à l’API…')).toBeTruthy()
  respond(Response.json({ name: 'Prométhée', apiVersion: 1 }))
  expect(await screen.findByText('Connecté à Prométhée · API v1')).toBeTruthy()
})
