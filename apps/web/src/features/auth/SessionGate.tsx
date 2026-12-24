import { lazy, Suspense, useState } from 'react'
import {
  Alert,
  Button,
  Box,
  Container,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { ApiError, createApiClient } from '@promethee/api-client'
import { Navigate, Route, Routes } from 'react-router-dom'
import { LibraryPage } from '../library/LibraryPage'
import { ProgressPage, progressPaths } from '../curriculum/ProgressPage'
import { ProjectsPage, ProjectPage } from '../projects/Pages'
import { InventoryPage } from '../inventory/InventoryPage'
import { WorkshopLayout } from '../../layouts/WorkshopLayout'
import { CatalogPage, CoursePage } from '../curriculum/Pages'
import { LessonPage } from '../curriculum/LessonPage'
import { lessonPath, lessonPlayPath } from '../curriculum/lessonPath'
import workshopArt from '../../assets/stitch/workshop.jpg'
import { WorkshopBrand } from '../../components/WorkshopBrand'
import { SurfacePanel } from '../../components/SurfacePanel'
import { designTokens } from '@promethee/design-tokens'
import { resolveLocale } from '@promethee/i18n'
import App from '../../App'
import { ProfilePhotoControls, profilePhotoKey } from './ProfilePhotoControls'
import { Preferences } from '../../components/Preferences'
import { DevicesPanel } from './DevicesPanel'
import { useRealtimeEvents } from '../realtime/useRealtimeEvents'

// The player and its animations load only when a lesson is played.
const LessonPlayerPage = lazy(() =>
  import('../curriculum/player/LessonPlayerPage').then((module) => ({
    default: module.LessonPlayerPage,
  })),
)

const sessionKey = ['session'] as const

function errorCode(error: unknown) {
  return error instanceof ApiError ? error.code : 'INTERNAL_ERROR'
}

export function SessionGate() {
  const { t, i18n } = useTranslation(['auth', 'common', 'errors'])
  const queryClient = useQueryClient()
  const [hadSession, setHadSession] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const form = useForm<{ email: string; password: string }>()
  const { ref: emailRef, ...emailInput } = form.register('email')
  const { ref: passwordRef, ...passwordInput } = form.register('password')
  const session = useQuery({
    queryKey: sessionKey,
    retry: false,
    refetchInterval: 60_000,
    queryFn: async ({ signal }) => {
      try {
        const profile = await client.getProfile(signal)
        if (!signal.aborted) setHadSession(true)
        return profile
      } catch (error) {
        if (error instanceof ApiError && error.code === 'UNAUTHENTICATED')
          return null
        throw error
      }
    },
  })
  const userId = session.data?.id
  useRealtimeEvents({ userId, url: client.eventsUrl(), sessionKey })
  const photo = useQuery({
    queryKey: profilePhotoKey(userId),
    queryFn: ({ signal }) => client.getProfilePhoto(signal),
    enabled: Boolean(userId),
    retry: false,
  })
  const submit = form.handleSubmit(async (values) => {
    setLoginError(null)
    try {
      const profile = await client.login(values)
      await queryClient.cancelQueries({ queryKey: sessionKey })
      form.reset()
      setHadSession(true)
      queryClient.setQueryData(sessionKey, profile)
    } catch (error) {
      form.resetField('password')
      setLoginError(errorCode(error))
    }
  })
  const logout = useMutation({
    mutationFn: client.logout,
    onSuccess: async () => {
      await queryClient.cancelQueries()
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== sessionKey[0],
      })
      setHadSession(false)
      setLoginError(null)
      queryClient.setQueryData(sessionKey, null)
    },
  })

  if (session.isSuccess && session.data) {
    const profile = session.data
    return (
      <WorkshopLayout
        displayName={profile.displayName}
        role={profile.role}
        photoSrc={
          photo.data?.image
            ? `data:image/jpeg;base64,${photo.data.image}`
            : undefined
        }
        profileActions={
          <ProfilePhotoControls
            key={profile.id}
            userId={profile.id}
            hasPhoto={Boolean(photo.data?.image)}
            loading={photo.isPending}
          />
        }
        accountActions={
          <Stack spacing={2}>
            <DevicesPanel key={profile.id} userId={profile.id} />
            {logout.isError && (
              <Alert severity="error">
                {t(`errors:${errorCode(logout.error)}`)}
              </Alert>
            )}
            <Button
              variant="outlined"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
            >
              {t(logout.isPending ? 'signingOut' : 'signOut')}
            </Button>
          </Stack>
        }
      >
        <Routes>
          <Route index element={<App profile={profile} />} />
          <Route
            path="projects"
            element={<ProjectsPage key={profile.id} userId={profile.id} />}
          />
          <Route
            path="projects/:projectId"
            element={<ProjectPage userId={profile.id} />}
          />
          <Route
            path="workshop/inventory"
            element={<InventoryPage key={profile.id} userId={profile.id} />}
          />
          {(['skills', 'history'] as const).map((view) => (
            <Route
              key={view}
              path={progressPaths[view]}
              element={
                <ProgressPage
                  key={profile.id}
                  userId={profile.id}
                  canReview={profile.role === 'ADMIN'}
                  view={view}
                />
              }
            />
          ))}
          {/* Addresses from before the progress page was created. */}
          <Route
            path="skills"
            element={<Navigate to={progressPaths.skills} replace />}
          />
          <Route
            path="history"
            element={<Navigate to={progressPaths.history} replace />}
          />
          <Route
            path="library"
            element={<LibraryPage key={profile.id} userId={profile.id} />}
          />
          <Route
            path="paths"
            element={
              <CatalogPage learnerAge={profile.age} userId={profile.id} />
            }
          />
          <Route
            path="paths/:courseSlug"
            element={<CoursePage userId={profile.id} />}
          />
          <Route
            path={lessonPath(':courseSlug', ':moduleSlug', ':lessonSlug')}
            element={<LessonPage userId={profile.id} />}
          />
          <Route
            path={lessonPlayPath(':courseSlug', ':moduleSlug', ':lessonSlug')}
            element={
              <Suspense
                fallback={
                  <Typography role="status">
                    {t('curriculum:loading')}
                  </Typography>
                }
              >
                <LessonPlayerPage userId={profile.id} />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </WorkshopLayout>
    )
  }

  return (
    <Container
      component="main"
      maxWidth="sm"
      sx={{ px: { xs: 4, sm: 6 }, py: { xs: 8, md: 16 } }}
    >
      <Stack spacing={5}>
        <WorkshopBrand />
        <Box
          component="header"
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: `${designTokens.radius.card}px`,
            display: 'grid',
            gap: 2,
            alignContent: 'end',
            minHeight: { xs: 250, sm: 320 },
            p: { xs: 5, sm: 7 },
            bgcolor: 'background.paper',
            color: designTokens.dark.text,
            backgroundImage: `linear-gradient(0deg, ${designTokens.dark.canvas} 4%, color-mix(in srgb, ${designTokens.dark.canvas} 74%, transparent) 63%, color-mix(in srgb, ${designTokens.dark.canvas} 28%, transparent)), url(${workshopArt})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          <Typography
            variant="overline"
            sx={{ color: designTokens.dark.primary }}
          >
            {t('common:workshop')}
          </Typography>
          <Typography component="h1" variant="h1">
            {t('welcomeWorkshop')}
          </Typography>
          <Typography>{t('common:tagline')}</Typography>
        </Box>
        <Preferences />
        {session.isPending && (
          <Typography role="status">{t('sessionLoading')}</Typography>
        )}
        {session.isError && (
          <>
            <Alert severity="error">
              {t(`errors:${errorCode(session.error)}`)}
            </Alert>
            <Button
              disabled={session.isFetching}
              onClick={() => void session.refetch()}
            >
              {t('common:retry')}
            </Button>
          </>
        )}
        {session.isSuccess && (
          <SurfacePanel>
            <Stack component="form" spacing={4} onSubmit={submit}>
              <Typography component="h2" variant="h5">
                {t('title')}
              </Typography>
              {hadSession && (
                <Alert severity="info">{t('sessionExpired')}</Alert>
              )}
              {loginError && (
                <Alert severity="error">{t(`errors:${loginError}`)}</Alert>
              )}
              <TextField
                {...emailInput}
                inputRef={emailRef}
                id="email"
                type="email"
                label={t('email')}
                autoComplete="username"
                required
                slotProps={{
                  htmlInput: { maxLength: 254, autoCapitalize: 'none' },
                }}
              />
              <TextField
                {...passwordInput}
                inputRef={passwordRef}
                id="password"
                label={t('password')}
                type="password"
                autoComplete="current-password"
                required
                slotProps={{ htmlInput: { maxLength: 256 } }}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={form.formState.isSubmitting}
              >
                {t(form.formState.isSubmitting ? 'signingIn' : 'signIn')}
              </Button>
            </Stack>
          </SurfacePanel>
        )}
      </Stack>
    </Container>
  )
}
