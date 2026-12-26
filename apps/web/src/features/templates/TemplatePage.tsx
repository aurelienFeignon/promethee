import { useEffect, useId, useMemo, useRef, useState } from 'react'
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
  isTextParameter,
  numberParameters,
  openscadDefines,
  templateIssues,
  templateSafetyPlaces,
} from '@promethee/api-client'
import type {
  Localized,
  Profile,
  TemplateIssue,
  TemplateNumberParameter,
  TemplateParameter,
  TemplateSource,
  TemplateValues,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient } from '../../api'
import { PageHeading } from '../../components/PageHeading'
import { ParentCodeField } from '../../components/ParentCodeField'
import { SurfacePanel } from '../../components/SurfacePanel'
import { CourseAudience } from '../curriculum/CourseAudience'
import { helpPaths } from '../help/HelpPages'
import { parseBinaryStl } from '../library/stl'
import { StlPreview } from '../library/StlPreview'
import { findTemplate } from './catalog'
import { Section, SheetList, SheetText, sizeOf } from './Sheet'
import type { StlTemplate } from './catalog'
import {
  RenderError,
  releaseRenderWorker,
  renderInWorker,
} from './renderClient'

type Locale = keyof Localized
type SafetyPlace = (typeof templateSafetyPlaces)[number]

/** The safety block of the sheet, shown in full at each of its places. */
function SafetyBlock({
  source,
  place,
  locale,
  adult,
}: {
  source: TemplateSource
  place: SafetyPlace
  locale: Locale
  /** An adult reads it with the child, not the other way round. */
  adult: boolean
}) {
  const { t } = useTranslation('library')
  // The sheet says where its block goes; nowhere else.
  if (!source.displayOrder.safety.includes(place)) return null
  return (
    <Section
      title={t(
        adult && place === 'beforeParameters'
          ? 'templateSafety_beforeParameters_adult'
          : `templateSafety_${place}`,
      )}
      warning
    >
      <SheetList items={source.safety} locale={locale} />
    </Section>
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
    const unit = parameter.unit ?? undefined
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

/** The bounds of a field, as the child reads them under it. */
function useBoundsText() {
  const { t } = useTranslation('library')
  return (parameter: TemplateParameter) =>
    isTextParameter(parameter)
      ? t('templateTextBounds', {
          min: parameter.minLength,
          max: parameter.maxLength,
        })
      : t('templateBounds', {
          min: parameter.min,
          max: parameter.max,
          step: parameter.step,
          unit: parameter.unit,
        })
}

/**
 * What the input of a field is: a number in the address and in the form
 * history; a text nowhere but in this page (A14 révisée), so no name the
 * browser could keep it under, no autofill, no spelling check.
 */
const inputOf = (parameter: TemplateParameter) =>
  isTextParameter(parameter)
    ? {
        inputMode: 'text' as const,
        autoComplete: 'off',
        autoCorrect: 'off',
        autoCapitalize: 'characters',
        spellCheck: false,
      }
    : {
        inputMode: 'decimal' as const,
        name: parameter.name,
        autoComplete: 'off',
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
  const boundsText = useBoundsText()
  const id = useId()
  return (
    <Stack spacing={1}>
      <TextField
        id={id}
        label={
          isTextParameter(parameter)
            ? parameter.label[locale]
            : t('templateField', {
                label: parameter.label[locale],
                unit: parameter.unit,
              })
        }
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
            {parameter.description[locale]} {boundsText(parameter)}
          </>
        }
        slotProps={{ htmlInput: inputOf(parameter) }}
      />
      <Typography variant="body2" color="text.secondary">
        <SheetText
          text={t('templateLearns', { text: parameter.learns[locale] })}
        />
      </Typography>
    </Stack>
  )
}

/**
 * The adult confirms values past the age bounds, or a child younger than
 * the template, for this page only. The confirmation is for the values of
 * `confirmKey` when the code was sent, not for those typed meanwhile.
 */
function AgeConfirmation({
  crossed,
  youngerThan,
  adult,
  locale,
  confirmKey,
  onConfirmed,
}: {
  crossed: TemplateNumberParameter[]
  /** The age of the template, when the child is younger or of unknown age. */
  youngerThan: number | null
  adult: boolean
  locale: Locale
  confirmKey: string
  onConfirmed: (key: string) => void
}) {
  const { t } = useTranslation(['library', 'errors'])
  const client = useApiClient()
  const [code, setCode] = useState('')
  const check = useMutation({
    mutationFn: (key: string) => client.checkParentCode(code).then(() => key),
    onSuccess: (key) => onConfirmed(key),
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
        {youngerThan !== null && (
          <Typography>
            {t('templateTooYoung', { minAge: youngerThan })}
          </Typography>
        )}
        {[...new Set(notes)].map((note) => (
          <Typography key={note}>{note}</Typography>
        ))}
        {adult ? (
          <FormControlLabel
            control={
              <Checkbox
                onChange={(_event, on) => on && onConfirmed(confirmKey)}
              />
            }
            label={t('templateAgeAdult')}
          />
        ) : (
          <Stack
            component="form"
            spacing={2}
            onSubmit={(event) => {
              event.preventDefault()
              check.mutate(confirmKey)
            }}
          >
            <Typography>{t('templateAgeChild')}</Typography>
            <ParentCodeField
              label={t('templateParentCode')}
              value={code}
              disabled={check.isPending}
              onChange={(event) => setCode(event.target.value)}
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

/**
 * The values of the address, for the declared numbers only: unchecked. A
 * text always starts from the sheet's default (A14 révisée).
 */
function initialTexts(source: TemplateSource, search: URLSearchParams) {
  return Object.fromEntries(
    source.parameters.map((parameter) => [
      parameter.name,
      isTextParameter(parameter)
        ? parameter.default
        : (search.get(parameter.name) ?? String(parameter.default)),
    ]),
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
  const [search, setSearch] = useSearchParams()
  // The numbers the address may suggest; the texts it never carries.
  const { numberNames, textNames } = useMemo(
    () => ({
      numberNames: numberParameters(source).map(({ name }) => name),
      textNames: source.parameters
        .filter(isTextParameter)
        .map(({ name }) => name),
    }),
    [source],
  )
  const suggested = numberNames.some((name) => search.has(name))
  const [texts, setTexts] = useState(() => initialTexts(source, search))
  // A text put in the address is dropped from it, and from the history.
  const textInAddress = textNames.some((name) => search.has(name))
  useEffect(() => {
    if (!textInAddress) return
    setSearch(
      (current) => {
        const kept = new URLSearchParams(current)
        for (const name of textNames) kept.delete(name)
        return kept
      },
      { replace: true },
    )
  }, [textInAddress, textNames, setSearch])
  const values = useMemo(
    () =>
      Object.fromEntries(
        source.parameters.map((parameter) => {
          const text = texts[parameter.name] ?? ''
          return [
            parameter.name,
            isTextParameter(parameter) ? text : parsed(text),
          ]
        }),
      ),
    [source, texts],
  )
  const key = JSON.stringify(values)
  // The adult confirms these very values: any change asks again.
  const [confirmedFor, setConfirmedFor] = useState<string | null>(null)
  const confirmed = confirmedFor === key
  // A child younger than the template sets it up with the adult beside
  // it: the code is asked once, before the first render.
  const { minAge } = source.audience
  const young =
    profile.role === 'CHILD' && (profile.age === null || profile.age < minAge)
  const [youngConfirmed, setYoungConfirmed] = useState(false)
  const issues = templateIssues(source, values, { adultConfirmed: confirmed })
  const physical = issues.filter(({ code }) => code !== 'AGE_BOUND')
  const crossed = physical.length
    ? []
    : crossedAgeBounds(source, values as TemplateValues)
  const asksAdult =
    (crossed.length > 0 && !confirmed) || (young && !youngConfirmed)
  // The render under way is given up when a value changes or the page
  // leaves; the kept worker goes with the page.
  const running = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      running.current?.abort()
      releaseRenderWorker()
    },
    [],
  )
  const render = useMutation({
    mutationFn: (signal: AbortSignal) =>
      renderInWorker(
        {
          scad,
          defines: openscadDefines(source, values),
          fonts: source.openscad.font ? [source.openscad.font.file] : [],
        },
        { signal },
      ),
  })
  const upload = useMutation({
    mutationFn: (stl: Blob) =>
      client.uploadArtifact(`${source.slug}.stl`, stl, {
        template: source.slug,
      }),
  })
  const result = render.data
  const done = result?.ok && result.check.ok ? result : null
  // One file for the preview, the download and the upload.
  const file = useMemo(
    () =>
      done ? new Blob([done.stl as BlobPart], { type: 'model/stl' }) : null,
    [done],
  )
  const mesh = useMemo(
    () =>
      done
        ? parseBinaryStl(
            new DataView(
              done.stl.buffer,
              done.stl.byteOffset,
              done.stl.byteLength,
            ),
          )
        : null,
    [done],
  )
  const [href, setHref] = useState<string | null>(null)
  useEffect(() => {
    if (!file) return setHref(null)
    const url = URL.createObjectURL(file)
    setHref(url)
    return () => URL.revokeObjectURL(url)
  }, [file])
  const descriptionId = useId()
  const filename = source.downloadName ?? `${source.slug}.stl`
  // A browser-only part is downloaded, never uploaded (A14 révisée).
  const uploads =
    !source.browserOnly && profile.privileges.includes('library.upload')
  const change = (name: string, text: string) => {
    // A new value leaves the last render and upload behind.
    running.current?.abort()
    render.reset()
    upload.reset()
    setTexts((current) => ({ ...current, [name]: text }))
  }
  const start = () => {
    running.current?.abort()
    running.current = new AbortController()
    render.mutate(running.current.signal)
  }
  const ready = issues.length === 0 && !asksAdult && !render.isPending
  const adult = profile.role !== 'CHILD'

  return (
    <>
      <SafetyBlock
        source={source}
        place="beforeParameters"
        locale={locale}
        adult={adult}
      />
      {source.privacy && (
        <Section title={t('templatePrivacy')}>
          <SheetList items={source.privacy} locale={locale} />
        </Section>
      )}
      {source.adultNotes.length > 0 && (
        <Section title={t('templateAdultNotes')}>
          <SheetList items={source.adultNotes} locale={locale} />
        </Section>
      )}
      <Section title={t('templateParameters')}>
        {suggested && <Alert severity="info">{t('templateSuggested')}</Alert>}
        <Stack
          component="form"
          spacing={4}
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (ready) start()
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
          {asksAdult && (
            <AgeConfirmation
              crossed={confirmed ? [] : crossed}
              youngerThan={young && !youngConfirmed ? minAge : null}
              adult={adult}
              locale={locale}
              confirmKey={key}
              onConfirmed={(confirmedKey) => {
                setConfirmedFor(confirmedKey)
                setYoungConfirmed(true)
              }}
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
                {t('templateCheckBed', sizeOf(result.check.size))}
              </Typography>
            </Stack>
          ) : (
            <Alert severity="error">
              {t(
                [`templateCheck_${result.check.code}`, 'templateCheck_other'],
                'size' in result.check ? sizeOf(result.check.size) : {},
              )}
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
      <SafetyBlock
        source={source}
        place="beforeSlicerChecks"
        locale={locale}
        adult={adult}
      />
      <Section title={t('templateSlicerTitle')}>
        <Typography color="text.secondary">
          {t('templateSlicerHelp')}
        </Typography>
        <SheetList items={source.slicerChecks} locale={locale} />
      </Section>
      <SafetyBlock
        source={source}
        place="beforeDownload"
        locale={locale}
        adult={adult}
      />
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
            {uploads && (
              <Button
                variant="outlined"
                disabled={upload.isPending || upload.isSuccess}
                onClick={() => upload.mutate(file!)}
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
