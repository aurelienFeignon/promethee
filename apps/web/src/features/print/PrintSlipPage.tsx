import { useEffect, useId, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  GlobalStyles,
  Link,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink, useParams } from 'react-router-dom'
import {
  ApiError,
  childrenKey,
  errorCode,
  printLaunchesKey,
  printLessonPaths,
  printSlipKey,
} from '@promethee/api-client'
import type { PrintLaunch, PrintSlip, Profile } from '@promethee/api-client'
import { printSlipSheet } from '@promethee/api-client/print-slip-sheet'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient } from '../../api'
import { NativeSelectField } from '../../components/NativeSelectField'
import { PageHeading } from '../../components/PageHeading'
import { ParentCodeField } from '../../components/ParentCodeField'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { Section, SheetList, sizeOf } from '../templates/Sheet'

/**
 * On paper, the slip alone: the rest of the page is hidden, and what
 * only works on the screen (buttons, the journal) with it.
 */
const printStyles = (
  <GlobalStyles
    styles={{
      '@media print': {
        'body *': { visibility: 'hidden' },
        '[data-print-slip], [data-print-slip] *': { visibility: 'visible' },
        '[data-print-slip]': { position: 'absolute', inset: '0 0 auto 0' },
        '[data-print-slip] [data-screen-only]': { display: 'none' },
        '[data-print-slip] .MuiPaper-root': {
          boxShadow: 'none',
          breakInside: 'avoid',
        },
      },
    }}
  />
)

/** The two blocking checks of T7, by the API on the file. */
function Checks({ check }: { check: PrintSlip['check'] }) {
  const { t } = useTranslation('library')
  if (!check.ok)
    return (
      <Alert severity="error">
        {t(
          [
            `printCheck_${check.code}`,
            `templateCheck_${check.code}`,
            'printCheck_other',
          ],
          'size' in check ? sizeOf(check.size) : {},
        )}
      </Alert>
    )
  return (
    <Section title={t('templateChecks')}>
      <Box component="ul" sx={{ m: 0, pl: 5, display: 'grid', gap: 1 }}>
        <Typography component="li">{t('templateCheckManifold')}</Typography>
        <Typography component="li">
          {t('templateCheckBed', sizeOf(check.size))}
        </Typography>
      </Box>
      <Typography color="text.secondary">{t('printChecksLimit')}</Typography>
    </Section>
  )
}

/**
 * The adult says it started the print on the printer's screen: on the
 * child's account with its parent code, on its own with a tick and the
 * child. The child can never say it in its place.
 */
function LaunchRecord({
  artifactId,
  profile,
}: {
  artifactId: string
  profile: Profile
}) {
  const { t } = useTranslation(['library', 'errors'])
  const client = useApiClient()
  const queryClient = useQueryClient()
  const id = useId()
  const adult = profile.role === 'PARENT'
  const children = useQuery({
    queryKey: childrenKey(profile.id),
    queryFn: ({ signal }) => client.listChildren(signal),
    enabled: adult,
  })
  const [childId, setChildId] = useState('')
  const [ticked, setTicked] = useState(false)
  const [code, setCode] = useState('')
  const [recorded, setRecorded] = useState<PrintLaunch | null>(null)
  const chosen = childId || children.data?.[0]?.id || ''
  const record = useMutation({
    mutationFn: () =>
      client.recordPrintLaunch(
        artifactId,
        adult
          ? { launched: true, childId: chosen }
          : { launched: true, parentCode: code },
      ),
    onSuccess: async (entry) => {
      setRecorded(entry)
      setTicked(false)
      await queryClient.invalidateQueries({
        queryKey: printLaunchesKey(profile.id, adult ? chosen : profile.id),
      })
    },
    onSettled: () => setCode(''),
  })
  const ready = adult ? ticked && chosen !== '' : code !== ''
  return (
    <Box data-screen-only>
      <SurfacePanel labelId={id}>
        <Stack
          component="form"
          spacing={3}
          onSubmit={(event) => {
            event.preventDefault()
            if (ready && !record.isPending) record.mutate()
          }}
        >
          <Typography id={id} component="h2" variant="h5">
            {t('printLaunchTitle')}
          </Typography>
          <Typography>{t('printLaunchHelp')}</Typography>
          {adult ? (
            <>
              <QueryState
                error={children.error}
                fetching={children.isFetching}
                retry={() => void children.refetch()}
              />
              {children.data?.length === 0 && (
                <Typography color="text.secondary">
                  {t('printLaunchNoChild')}
                </Typography>
              )}
              {children.data && children.data.length > 1 && (
                <NativeSelectField
                  label={t('printLaunchChildLabel')}
                  value={chosen}
                  onChange={(event) => setChildId(event.target.value)}
                  sx={{ maxWidth: 360 }}
                >
                  {children.data.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.displayName}
                    </option>
                  ))}
                </NativeSelectField>
              )}
              {chosen && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={ticked}
                      onChange={(_event, on) => setTicked(on)}
                    />
                  }
                  label={t('printLaunchAdult')}
                />
              )}
            </>
          ) : (
            <>
              <Typography>{t('printLaunchChild')}</Typography>
              <ParentCodeField
                label={t('templateParentCode')}
                value={code}
                disabled={record.isPending}
                onChange={(event) => setCode(event.target.value)}
                sx={{ maxWidth: 360 }}
              />
            </>
          )}
          {record.isError && (
            <Typography role="alert" color="error.main">
              {t(`errors:${errorCode(record.error)}`)}
            </Typography>
          )}
          {recorded && (
            <Alert severity="success" role="status">
              {t('printLaunchRecorded', {
                adult: recorded.adult,
                name: recorded.filename,
              })}
            </Alert>
          )}
          <Button
            type="submit"
            variant="outlined"
            disabled={!ready || record.isPending}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('printLaunchRecord')}
          </Button>
        </Stack>
      </SurfacePanel>
    </Box>
  )
}

/** Where the lessons a child must do first lead (D6). */
function LessonsRequired({ error }: { error: unknown }) {
  const { t } = useTranslation('library')
  const params = error instanceof ApiError ? error.params : undefined
  // Only a page of the lessons the slip asks for.
  const path = printLessonPaths.find((known) => known === params?.path)
  return (
    <Alert severity="info">
      <Stack spacing={1}>
        <span>{t('printLessonRequired')}</span>
        {path && (
          <Link component={RouterLink} to={path}>
            {t('printLessonOpen')}
          </Link>
        )}
      </Stack>
    </Alert>
  )
}

/**
 * The print slip of a library file (ADR 0006, T8): the verdict of the two
 * checks, the four settings the lessons teach, the role of the adult, the
 * checklist in its four moments and the USB stick procedure, quoted word
 * for word. Prométhée sends nothing to the printer.
 */
export function PrintSlipPage({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation('library')
  const locale = resolveLocale(i18n.resolvedLanguage)
  const client = useApiClient()
  const { artifactId = '' } = useParams()
  const slip = useQuery({
    queryKey: printSlipKey(profile.id, artifactId),
    queryFn: ({ signal }) => client.getPrintSlip(artifactId, signal),
    retry: false,
  })
  const adult = profile.role === 'PARENT'
  const filename = slip.data?.artifact.filename
  useEffect(() => {
    document.title = filename
      ? `${t('printEyebrow')} · ${filename}`
      : t('printEyebrow')
  }, [filename, t])
  const back = (
    <Button
      component={RouterLink}
      to="/library"
      data-screen-only
      sx={{ alignSelf: 'start' }}
    >
      {t('templateBack')}
    </Button>
  )
  if (slip.isError && errorCode(slip.error) === 'LESSON_REQUIRED')
    return (
      <Stack component="main" spacing={4} sx={{ py: 2 }}>
        <PageHeading
          eyebrow={t('printEyebrow')}
          title={t('printLessonTitle')}
        />
        <LessonsRequired error={slip.error} />
        {back}
      </Stack>
    )
  if (!slip.data)
    return (
      <Stack component="main" spacing={4} sx={{ py: 2 }}>
        <QueryState
          loading={slip.isPending}
          loadingText={t('printLoading')}
          error={slip.error}
          fetching={slip.isFetching}
          retry={() => void slip.refetch()}
        />
        {back}
      </Stack>
    )
  const { artifact, check } = slip.data
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }} data-print-slip>
      {printStyles}
      <PageHeading
        eyebrow={t('printEyebrow')}
        title={artifact.filename}
        summary={t('printSummary')}
      />
      <Checks check={check} />
      {check.ok && (
        <>
          <Stack
            direction="row"
            spacing={2}
            useFlexGap
            data-screen-only
            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
          >
            <Button
              variant="contained"
              onClick={() => window.print()}
              startIcon={<WorkshopIcon icon="download" />}
            >
              {t('printPrint')}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {t('printPrintHelp')}
            </Typography>
          </Stack>
          <Section title={t('printSettings')}>
            <Typography color="text.secondary">
              {t('printSettingsHelp')}
            </Typography>
            {printSlipSheet.settings.map(({ id, quotes }) => (
              <Stack key={id} spacing={2}>
                <Typography component="h3" variant="subtitle1">
                  {t(`printSetting_${id}`)}
                </Typography>
                <SheetList items={quotes} locale={locale} ordered={false} />
              </Stack>
            ))}
          </Section>
          <Section title={t('printAdult')}>
            <SheetList
              items={printSlipSheet.adult}
              locale={locale}
              ordered={false}
            />
          </Section>
          <Section
            title={t(adult ? 'printChecklist_adult' : 'printChecklist')}
            warning
          >
            {printSlipSheet.checklist.map(({ id, quotes }) => (
              <Stack key={id} spacing={2}>
                <Typography component="h3" variant="subtitle1">
                  {t(`printMoment_${id}`)}
                </Typography>
                <SheetList items={quotes} locale={locale} ordered={false} />
              </Stack>
            ))}
          </Section>
          <Section title={t('printUsb')}>
            <SheetList items={printSlipSheet.usb} locale={locale} />
          </Section>
          <LaunchRecord artifactId={artifact.id} profile={profile} />
        </>
      )}
      {back}
    </Stack>
  )
}
