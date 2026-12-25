import { Fragment, useEffect, useId, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  Link as RouterLink,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import {
  crossedAgeBounds,
  errorCode,
  openscadDefines,
  templateIssues,
  templateSafetyPlaces,
} from '@promethee/api-client'
import type {
  Localized,
  Profile,
  TemplateIssue,
  TemplateParameter,
  TemplateSource,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient } from '../../api'
import { PageHeading } from '../../components/PageHeading'
import { SurfacePanel } from '../../components/SurfacePanel'
import { CourseAudience } from '../curriculum/CourseAudience'
import { helpPaths } from '../help/HelpPages'
import { parseBinaryStl } from '../library/stl'
import { StlPreview } from '../library/StlPreview'
import { findTemplate } from './catalog'
import type { StlTemplate } from './catalog'
import { RenderError, renderInWorker } from './renderClient'

type Locale = keyof Localized
type SafetyPlace = (typeof templateSafetyPlaces)[number]

/** A reviewed text, its `code` spans written as code. */
function SheetText({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, index) =>
        index % 2 ? (
          <Box component="code" key={index} sx={{ fontFamily: 'monospace' }}>
            {part}
          </Box>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  )
}

/** A list of reviewed texts, in their order. */
function SheetList({ items, locale }: { items: Localized[]; locale: Locale }) {
  return (
    <Box component="ol" sx={{ m: 0, pl: 5, display: 'grid', gap: 2 }}>
      {items.map((item) => (
        <Typography component="li" key={item.fr}>
          <SheetText text={item[locale]} />
        </Typography>
      ))}
    </Box>
  )
}

/** The safety block of the sheet, shown in full at each of its places. */
function SafetyBlock({
  source,
  place,
  locale,
}: {
  source: TemplateSource
  place: SafetyPlace
  locale: Locale
}) {
  const { t } = useTranslation('library')
  const id = useId()
  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography id={id} component="h2" variant="h5" color="warning.main">
          {t(`templateSafety_${place}`)}
        </Typography>
        <SheetList items={source.safety} locale={locale} />
      </Stack>
    </SurfacePanel>
  )
}

/** A number as typed: a comma or a point, nothing else. */
function parsed(text: string): unknown {
  return /^\s*-?\d+(?:[.,]\d+)?\s*$/.test(text)
    ? Number(text.replace(',', '.'))
    : text
}

/** The text of an issue, in the words of the sheet for a rule. */
function useIssueText(locale: Locale) {
  const { t } = useTranslation('library')
  return (issue: TemplateIssue, parameter: TemplateParameter) => {
    const unit = parameter.unit
    switch (issue.code) {
      case 'RULE':
        return issue.message[locale].replace('{min}', String(issue.min))
      case 'BELOW_MIN':
      case 'ABOVE_MAX':
      case 'AGE_BOUND':
        return t(`issue_${issue.code}`, { limit: issue.limit, unit })
      case 'OFF_STEP':
        return t('issue_OFF_STEP', { step: issue.step, unit })
      default:
        return t(`issue_${issue.code}`)
    }
  }
}

function ParameterField({
  parameter,
  text,
  issue,
  locale,
  onChange,
}: {
  parameter: TemplateParameter
  text: string
  issue: TemplateIssue | undefined
  locale: Locale
  onChange: (text: string) => void
}) {
  const { t } = useTranslation('library')
  const issueText = useIssueText(locale)
  const id = useId()
  const { name, unit, min, max, step } = parameter
  return (
    <Stack spacing={1}>
      <TextField
        id={id}
        label={t('templateField', { label: parameter.label[locale], unit })}
        value={text}
        onChange={(event) => onChange(event.target.value)}
        error={issue !== undefined && issue.code !== 'AGE_BOUND'}
        helperText={
          <>
            {issue && (
              <Box component="span" sx={{ display: 'block' }}>
                {issueText(issue, parameter)}
              </Box>
            )}
            {parameter.description[locale]}{' '}
            {t('templateBounds', { min, max, step, unit })}
          </>
        }
        slotProps={{
          htmlInput: { inputMode: 'decimal', name, autoComplete: 'off' },
        }}
      />
      <Typography variant="body2" color="text.secondary">
        <SheetText
          text={t('templateLearns', { text: parameter.learns[locale] })}
        />
      </Typography>
    </Stack>
  )
}

/** The adult confirms values past the age bounds, for this page only. */
function AgeConfirmation({
  crossed,
  adult,
  locale,
  onConfirmed,
}: {
  crossed: TemplateParameter[]
  adult: boolean
  locale: Locale
  onConfirmed: () => void
}) {
  const { t } = useTranslation(['library', 'errors'])
  const client = useApiClient()
  const [code, setCode] = useState('')
  const check = useMutation({
    mutationFn: () => client.checkParentCode(code),
    onSuccess: onConfirmed,
    onSettled: () => setCode(''),
  })
  const notes = crossed.flatMap(({ ageBoundsNote }) =>
    ageBoundsNote ? [ageBoundsNote[locale]] : [],
  )
  return (
    <Alert severity="warning" aria-label={t('templateAgeTitle')}>
      <Stack spacing={2}>
        <Typography component="h3" variant="subtitle1">
          {t('templateAgeTitle')}
        </Typography>
        {[...new Set(notes)].map((note) => (
          <Typography key={note}>{note}</Typography>
        ))}
        {adult ? (
          <FormControlLabel
            control={
              <Checkbox onChange={(_event, on) => on && onConfirmed()} />
            }
            label={t('templateAgeAdult')}
          />
        ) : (
          <Stack
            component="form"
            spacing={2}
            onSubmit={(event) => {
              event.preventDefault()
              check.mutate()
            }}
          >
            <Typography>{t('templateAgeChild')}</Typography>
            <TextField
              label={t('templateParentCode')}
              type="password"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              slotProps={{
                htmlInput: {
                  inputMode: 'numeric',
                  autoComplete: 'off',
                  maxLength: 12,
                },
              }}
            />
            {check.isError && (
              <Typography role="alert" color="error.main">
                {t(`errors:${errorCode(check.error)}`)}
              </Typography>
            )}
            <Button
              type="submit"
              variant="outlined"
              disabled={!code || check.isPending}
              sx={{ alignSelf: 'flex-start' }}
            >
              {t('templateConfirm')}
            </Button>
          </Stack>
        )}
      </Stack>
    </Alert>
  )
}

/** The values of the address, for the declared names only: unchecked. */
function initialTexts(source: TemplateSource, search: URLSearchParams) {
  return Object.fromEntries(
    source.parameters.map(({ name, default: value }) => [
      name,
      search.get(name) ?? String(value),
    ]),
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId()
  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography id={id} component="h2" variant="h5">
          {title}
        </Typography>
        {children}
      </Stack>
    </SurfacePanel>
  )
}

function TemplateForm({
  template: { source, scad },
  profile,
}: {
  template: StlTemplate
  profile: Profile
}) {
  const { t, i18n } = useTranslation(['library', 'errors'])
  const locale = resolveLocale(i18n.resolvedLanguage)
  const client = useApiClient()
  const [search] = useSearchParams()
  const suggested = source.parameters.some(({ name }) => search.has(name))
  const [texts, setTexts] = useState(() => initialTexts(source, search))
  const values = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(texts).map(([name, text]) => [name, parsed(text)]),
      ),
    [texts],
  )
  const key = JSON.stringify(values)
  // The adult confirms these very values: any change asks again.
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null)
  const confirmed = confirmedFor === key
  const issues = templateIssues(source, values, { adultConfirmed: confirmed })
  const physical = issues.filter(({ code }) => code !== 'AGE_BOUND')
  const crossed = physical.length
    ? []
    : crossedAgeBounds(source, values as Record<string, number>)
  const render = useMutation({
    mutationFn: () =>
      renderInWorker({ scad, defines: openscadDefines(source, values) }),
  })
  const upload = useMutation({
    mutationFn: (stl: Uint8Array) =>
      client.uploadTemplatePart(
        source.slug,
        new Blob([stl as BlobPart], { type: 'model/stl' }),
      ),
  })
  const result = render.data
  const done = result?.ok && result.check.ok ? result : null
  const mesh = useMemo(
    () => (done ? parseBinaryStl(done.stl.slice().buffer) : null),
    [done],
  )
  const [href, setHref] = useState<string | null>(null)
  useEffect(() => {
    if (!done) return setHref(null)
    const url = URL.createObjectURL(new Blob([done.stl as BlobPart]))
    setHref(url)
    return () => URL.revokeObjectURL(url)
  }, [done])
  const descriptionId = useId()
  const filename = `${source.slug}.stl`
  const change = (name: string, text: string) => {
    // A new value leaves the last render and upload behind.
    render.reset()
    upload.reset()
    setTexts((current) => ({ ...current, [name]: text }))
  }
  const ready = issues.length === 0 && !render.isPending

  return (
    <>
      <SafetyBlock source={source} place="beforeParameters" locale={locale} />
      <Section title={t('templateParameters')}>
        {suggested && <Alert severity="info">{t('templateSuggested')}</Alert>}
        <Stack
          component="form"
          spacing={4}
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (ready) render.mutate()
          }}
        >
          {source.parameters.map((parameter) => (
            <ParameterField
              key={parameter.name}
              parameter={parameter}
              text={texts[parameter.name] ?? ''}
              issue={issues.find(({ name }) => name === parameter.name)}
              locale={locale}
              onChange={(text) => change(parameter.name, text)}
            />
          ))}
          {crossed.length > 0 && !confirmed && (
            <AgeConfirmation
              crossed={crossed}
              adult={profile.role === 'PARENT'}
              locale={locale}
              onConfirmed={() => setConfirmedFor(key)}
            />
          )}
          {crossed.length > 0 && confirmed && (
            <Typography role="status">{t('templateConfirmed')}</Typography>
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={!ready}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('templateRender')}
          </Button>
        </Stack>
        {render.isPending && (
          <Stack
            direction="row"
            spacing={2}
            role="status"
            sx={{ alignItems: 'center' }}
          >
            <CircularProgress size={18} aria-hidden="true" />
            <span>{t('templateRendering')}</span>
          </Stack>
        )}
        {render.isError && (
          <Alert severity="error">
            {t(
              render.error instanceof RenderError &&
                render.error.code === 'RENDER_TIMEOUT'
                ? 'templateRenderTimeout'
                : 'templateRenderBroken',
            )}
          </Alert>
        )}
        {result && !result.ok && (
          <Alert severity="error">
            <Typography>{t('templateRenderRefused')}</Typography>
            {result.messages.map((message) => (
              <Typography key={message} sx={{ fontFamily: 'monospace' }}>
                {message}
              </Typography>
            ))}
          </Alert>
        )}
      </Section>
      {result?.ok && (
        <Section title={t('templateResult')}>
          <Typography component="h3" variant="subtitle1">
            {t('templateChecks')}
          </Typography>
          {result.check.ok ? (
            <Stack component="ul" spacing={1} sx={{ m: 0, pl: 5 }}>
              <Typography component="li">
                {t('templateCheckManifold')}
              </Typography>
              <Typography component="li" id={descriptionId}>
                {t('templateCheckBed', {
                  x: result.check.size[0],
                  y: result.check.size[1],
                  z: result.check.size[2],
                })}
              </Typography>
            </Stack>
          ) : (
            <Alert severity="error">
              {result.check.code === 'NOT_MANIFOLD'
                ? t('templateCheck_NOT_MANIFOLD')
                : result.check.code === 'OUT_OF_BED'
                  ? t('templateCheck_OUT_OF_BED', {
                      x: result.check.size[0],
                      y: result.check.size[1],
                      z: result.check.size[2],
                    })
                  : t('templateCheck_other')}
            </Alert>
          )}
          <Typography color="text.secondary">
            {t('templateChecksLimit')}
          </Typography>
          <Typography color="text.secondary">
            {t('templateRenderTime', { ms: result.renderMs })}
          </Typography>
          {mesh && (
            <StlPreview
              mesh={mesh}
              label={t('viewerLabel', { name: filename })}
              descriptionId={descriptionId}
            />
          )}
        </Section>
      )}
      <Section title={t('templateOrientation')}>
        <Typography>
          <SheetText text={source.printOrientation[locale]} />
        </Typography>
      </Section>
      <SafetyBlock source={source} place="beforeSlicerChecks" locale={locale} />
      <Section title={t('templateSlicerTitle')}>
        <Typography color="text.secondary">
          {t('templateSlicerHelp')}
        </Typography>
        <SheetList items={source.slicerChecks} locale={locale} />
      </Section>
      {source.adultNotes.length > 0 && (
        <Section title={t('templateAdultNotes')}>
          <SheetList items={source.adultNotes} locale={locale} />
        </Section>
      )}
      <SafetyBlock source={source} place="beforeDownload" locale={locale} />
      {done && (
        <SurfacePanel>
          <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
            {href && (
              <Button
                component="a"
                variant="contained"
                href={href}
                download={filename}
              >
                {t('templateDownload', { name: filename })}
              </Button>
            )}
            {profile.privileges.includes('library.upload') && (
              <Button
                variant="outlined"
                disabled={upload.isPending || upload.isSuccess}
                onClick={() => upload.mutate(done.stl)}
              >
                {t(upload.isPending ? 'templateUploading' : 'templateUpload')}
              </Button>
            )}
            {upload.isSuccess && (
              <Typography role="status">
                {t('templateUploaded', { name: upload.data.filename })}{' '}
                <Link component={RouterLink} to="/library">
                  {t('title')}
                </Link>
              </Typography>
            )}
            {upload.isError && (
              <Alert severity="error">
                {t(`errors:${errorCode(upload.error)}`)}
              </Alert>
            )}
          </Stack>
        </SurfacePanel>
      )}
    </>
  )
}

/** The page of a reviewed template: its sheet, its form, its part. */
export function TemplatePage({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation('library')
  const locale = resolveLocale(i18n.resolvedLanguage)
  const { templateSlug } = useParams()
  const template = findTemplate(templateSlug)
  useEffect(() => {
    if (template) document.title = template.source.title[locale]
  }, [template, locale])
  if (!template)
    return (
      <Stack component="main" spacing={4}>
        <Alert severity="info">{t('templateNotFound')}</Alert>
        <Button
          component={RouterLink}
          to="/library"
          sx={{ alignSelf: 'start' }}
        >
          {t('templateBack')}
        </Button>
      </Stack>
    )
  const { source } = template
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <PageHeading
        eyebrow={t('templateEyebrow')}
        title={source.title[locale]}
        summary={source.summary[locale]}
      />
      <CourseAudience
        audience={{ minAge: source.audience.minAge, maxAge: null }}
        learnerAge={profile.age}
      />
      <Section title={t('templateGoal')}>
        <Typography>{source.learningGoal[locale]}</Typography>
        <Typography component="h3" variant="subtitle1">
          {t('templatePrerequisites')}
        </Typography>
        <Stack component="ul" spacing={1} sx={{ m: 0, pl: 5 }}>
          {source.prerequisites.map(({ course, lesson, title }) => (
            <li key={`${course}/${lesson}`}>
              <Link component={RouterLink} to={`/paths/${course}`}>
                {title[locale]}
              </Link>
            </li>
          ))}
        </Stack>
      </Section>
      <TemplateForm
        key={`${source.slug}:${profile.id}`}
        template={template}
        profile={profile}
      />
      <Link component={RouterLink} to={helpPaths.about}>
        {t('templateAbout')}
      </Link>
    </Stack>
  )
}
