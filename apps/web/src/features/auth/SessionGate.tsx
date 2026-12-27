import { lazy, Suspense, useEffect, useState } from 'react'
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
import {
  accountPaths,
  errorCode,
  helpPaths,
  signInIdentifier,
} from '@promethee/api-client'
import type { Profile } from '@promethee/api-client'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useApiClient } from '../../api'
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
import App from '../../App'
import { ProfilePhotoControls, profilePhotoKey } from './ProfilePhotoControls'
import { Preferences } from '../../components/Preferences'
import { DevicesPanel } from './DevicesPanel'
import { useRealtimeEvents } from '../realtime/useRealtimeEvents'
import { credentialsPath } from '@promethee/api-client'
import { AccountLinks } from '../accounts/AccountLinks'
import { CredentialsPage } from '../accounts/CredentialsPage'
import { AssistantAction } from '../assistant/AssistantAction'
import { AssistantSubjectProvider } from '../assistant/AssistantSubject'
import { ApprovalsPage } from '../accounts/ApprovalsPage'
import { FamilyPage } from '../accounts/FamilyPage'
import { SignUpForm } from '../accounts/SignUpForm'
import { TransparencyPage } from '../accounts/TransparencyPage'
import { WaitingPage } from '../accounts/WaitingPage'
import { AboutPage, AiDataPage, EmergencyPage } from '../help/HelpPages'
import { sessionKey } from './sessionKey'

// The player and its animations load only when a lesson is played.
// The form of a template and its worker load with its page (T7).
const TemplatePage = lazy(() =>
  import('../templates/TemplatePage').then((module) => ({
    default: module.TemplatePage,
  })),
)
// The slip of a print and its sheet load with their page (T8).
const PrintSlipPage = lazy(() =>
  import('../print/PrintSlipPage').then((module) => ({
    default: module.PrintSlipPage,
  })),
)
const CircuitCheckPage = lazy(() =>
  import('../circuit/CircuitCheckPage').then((module) => ({
    default: module.CircuitCheckPage,
  })),
)
const LessonPlayerPage = lazy(() =>
  import('../curriculum/player/LessonPlayerPage').then((module) => ({
    default: module.LessonPlayerPage,
  })),
)

export function SessionGate() {
  const { t } = useTranslation(['auth', 'accounts', 'common', 'errors'])
  const [signingUp, setSigningUp] = useState(false)
  const [requested, setRequested] = useState(false)
  const queryClient = useQueryClient()
  const [hadSession, setHadSession] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const client = useApiClient()
  const form = useForm<{ identifier: string; password: string }>()
  const { ref: emailRef, ...emailInput } = form.register('identifier')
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
        if (errorCode(error) === 'UNAUTHENTICATED') return null
        throw error
      }
    },
  })
  const active = session.data?.status === 'ACTIVE'
  const userId = session.data?.id
  // A pending account has no stream: the API refuses it.
  useRealtimeEvents({
    userId: active ? userId : undefined,
    url: client.eventsUrl(),
    sessionKey,
  })
  const hasPhoto = Boolean(session.data?.privileges.includes('profile.photo'))
  const photo = useQuery({
    queryKey: profilePhotoKey(userId),
    queryFn: ({ signal }) => client.getProfilePhoto(signal),
    enabled: Boolean(userId) && hasPhoto,
    retry: false,
  })
  // A code refused to the child changes its rights: the profile is read
  // again at once rather than at the next minute (ADR 0003).
  useEffect(() => {
    const refresh = (event: {
      type: string
      action?: { type: string; error?: unknown }
    }) => {
      if (
        event.type === 'updated' &&
        event.action?.type === 'error' &&
        errorCode(event.action.error) === 'PRIVILEGE_REQUIRED'
      )
        void queryClient.invalidateQueries({ queryKey: sessionKey })
    }
    const queries = queryClient.getQueryCache().subscribe(refresh)
    const mutations = queryClient.getMutationCache().subscribe(refresh)
    return () => {
      queries()
      mutations()
    }
  }, [queryClient])
  const opened = async (profile: Profile) => {
    await queryClient.cancelQueries({ queryKey: sessionKey })
    form.reset()
    setHadSession(true)
    setSigningUp(false)
    queryClient.setQueryData(sessionKey, profile)
  }
  const submit = form.handleSubmit(async ({ identifier, password }) => {
    setLoginError(null)
    try {
      // A child signs in by its identifier, an adult by its email.
      const profile = await client.login({
        ...signInIdentifier(identifier),
        password,
      })
      await opened(profile)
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

  const signOut = (
    <>
      {logout.isError && (
        <Alert severity="error">{t(`errors:${errorCode(logout.error)}`)}</Alert>
      )}
      <Button
        variant="outlined"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        {t(logout.isPending ? 'signingOut' : 'signOut')}
      </Button>
    </>
  )

  if (session.isSuccess && session.data && !active) {
    return (
      <Container
        component="main"
        maxWidth="sm"
        sx={{ px: { xs: 4, sm: 6 }, py: { xs: 8, md: 16 } }}
      >
        <Stack spacing={5}>
          <WorkshopBrand />
          <Preferences />
          <WaitingPage profile={session.data} />
          {signOut}
        </Stack>
      </Container>
    )
  }

  if (session.isSuccess && session.data) {
    const profile = session.data
    const adult = profile.role === 'PARENT'
    return (
      // Pages declare the lesson or the project the assistant is about.
      <AssistantSubjectProvider key={profile.id}>
        <WorkshopLayout
          displayName={profile.displayName}
          role={profile.role}
          headerAction={(context) => (
            <AssistantAction
              key={profile.id}
              userId={profile.id}
              context={context}
              learner={adult ? undefined : (profile.assistant ?? null)}
            />
          )}
          photoSrc={
            photo.data?.image
              ? `data:image/jpeg;base64,${photo.data.image}`
              : undefined
          }
          profileActions={
            hasPhoto && (
              <ProfilePhotoControls
                key={profile.id}
                userId={profile.id}
                hasPhoto={Boolean(photo.data?.image)}
                loading={photo.isPending}
              />
            )
          }
          accountActions={
            <Stack spacing={2}>
              <AccountLinks profile={profile} />
              {adult && <DevicesPanel key={profile.id} userId={profile.id} />}
              {signOut}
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
            <Route
              path="workshop/circuit"
              element={
                <Suspense
                  fallback={
                    <Typography role="status">
                      {t('inventory:circuitLoading')}
                    </Typography>
                  }
                >
                  <CircuitCheckPage key={profile.id} profile={profile} />
                </Suspense>
              }
            />
            {(['skills', 'history'] as const).map((view) => (
              <Route
                key={view}
                path={progressPaths[view]}
                element={
                  <ProgressPage
                    key={profile.id}
                    userId={profile.id}
                    canReview={profile.role === 'PARENT'}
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
              path="library/templates/:templateSlug"
              element={
                <Suspense
                  fallback={
                    <Typography role="status">
                      {t('library:loading')}
                    </Typography>
                  }
                >
                  <TemplatePage profile={profile} />
                </Suspense>
              }
            />
            <Route
              path="library/:artifactId/print"
              element={
                <Suspense
                  fallback={
                    <Typography role="status">
                      {t('library:printLoading')}
                    </Typography>
                  }
                >
                  <PrintSlipPage profile={profile} />
                </Suspense>
              }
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
            {adult && (
              <Route
                path={accountPaths.family}
                element={<FamilyPage key={profile.id} userId={profile.id} />}
              />
            )}
            {adult && (
              <Route
                path={credentialsPath}
                element={
                  <CredentialsPage key={profile.id} userId={profile.id} />
                }
              />
            )}
            {!adult && (
              <Route
                path={accountPaths.transparency}
                element={
                  <TransparencyPage key={profile.id} userId={profile.id} />
                }
              />
            )}
            {profile.operator && (
              <Route
                path={accountPaths.approvals}
                element={<ApprovalsPage key={profile.id} userId={profile.id} />}
              />
            )}
            <Route path={helpPaths.emergency} element={<EmergencyPage />} />
            <Route path={helpPaths.aiAndData} element={<AiDataPage />} />
            <Route path={helpPaths.about} element={<AboutPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </WorkshopLayout>
      </AssistantSubjectProvider>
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
        {session.isSuccess && signingUp && (
          <SignUpForm
            onSignedUp={(profile) => {
              if (profile) void opened(profile)
              else {
                setSigningUp(false)
                setRequested(true)
              }
            }}
            onCancel={() => setSigningUp(false)}
          />
        )}
        {session.isSuccess && !signingUp && (
          <SurfacePanel>
            <Stack component="form" spacing={4} onSubmit={submit}>
              <Typography component="h2" variant="h5">
                {t('title')}
              </Typography>
              {requested && (
                <Alert severity="success">{t('accounts:requested')}</Alert>
              )}
              {hadSession && !requested && (
                <Alert severity="info">{t('sessionExpired')}</Alert>
              )}
              {loginError && (
                <Alert severity="error">{t(`errors:${loginError}`)}</Alert>
              )}
              <TextField
                {...emailInput}
                inputRef={emailRef}
                id="email"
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
              <Button onClick={() => setSigningUp(true)}>
                {t('accounts:createAccount')}
              </Button>
            </Stack>
          </SurfacePanel>
        )}
      </Stack>
    </Container>
  )
}
