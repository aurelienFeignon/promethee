import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { I18nextProvider } from 'react-i18next'
import { createI18n, resolveLocale } from '@promethee/i18n'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import '@fontsource-variable/jetbrains-mono'
import { languageStorageKey } from './components/Preferences'
import { SessionGate } from './features/auth/SessionGate'
import { theme } from './theme'

const queryClient = new QueryClient()
const root = document.getElementById('root')
if (!root) throw new Error('Application root is missing')

void createI18n(
  resolveLocale(localStorage.getItem(languageStorageKey) ?? undefined),
).then((i18n) => {
  const applyLanguage = (value: string) => {
    const language = resolveLocale(value)
    document.documentElement.lang = language
    document.documentElement.dir = i18n.dir(language)
  }
  applyLanguage(i18n.language)
  i18n.on('languageChanged', applyLanguage)
  createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <ThemeProvider
          theme={theme}
          defaultMode="dark"
          disableTransitionOnChange
          modeStorageKey="promethee-theme"
        >
          <CssBaseline />
          <QueryClientProvider client={queryClient}>
            <BrowserRouter>
              <Routes>
                <Route path="*" element={<SessionGate />} />
              </Routes>
            </BrowserRouter>
          </QueryClientProvider>
        </ThemeProvider>
      </I18nextProvider>
    </StrictMode>,
  )
})
