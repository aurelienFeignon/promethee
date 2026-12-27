import { useEffect, useId, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import type { Control, UseFormRegister } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import {
  circuitDisclaimer,
  circuitFormBuilds,
  circuitFormCells,
  circuitFormKinds,
  circuitIssueGroups,
  circuitIssueValues,
  circuitLessonPaths,
  circuitMaterialWarns,
  circuitMinAge,
  circuitNetlistSchema,
  circuitPartIdErrors,
  circuitPinChoices,
  circuitRefusedSources,
  ledColors,
  ledCurrentLimitMa,
  maxCircuitLabel,
  maxCircuitNets,
  maxCircuitNote,
  maxCircuitParts,
  maxHolderCells,
  netlistOf,
  newCircuitPart,
  errorCode,
  requiredLessonPath,
} from '@promethee/api-client'
import type {
  CircuitCheck,
  CircuitFormValues,
  CircuitNetlistInput,
  Profile,
} from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { useApiClient } from '../../api'
import { NativeSelectField } from '../../components/NativeSelectField'
import { PageHeading } from '../../components/PageHeading'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoFontFamily, raisedSx } from '../../theme'
import { inventoryPickerKey } from '../inventory/useInventory'
import {
  CircuitLessonAlert,
  CircuitRefusal,
  CircuitStopRule,
  SimulatorLinks,
} from './CircuitAlerts'
import { Section } from '../templates/Sheet'

type Values = CircuitFormValues

/** One part of the diagram: its name, its kind, its value, its item. */
function PartFields({
  index,
  control,
  register,
  errors,
  items,
  onRemove,
}: {
  index: number
  control: Control<Values>
  register: UseFormRegister<Values>
  errors: string | undefined
  items: readonly { id: string; name: string }[]
  onRemove: () => void
}) {
  const { t } = useTranslation('inventory')
  const row = useWatch({ control, name: `parts.${index}` })
  return (
    <Stack
      component="li"
      spacing={2}
      sx={{ ...raisedSx, p: 3, borderRadius: 2, listStyle: 'none' }}
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: {
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(4, minmax(0, 1fr))',
          },
          alignItems: 'start',
        }}
      >
        <TextField
          label={t('circuitPartId')}
          error={Boolean(errors)}
          helperText={errors}
          slotProps={{ htmlInput: { maxLength: 12, spellCheck: false } }}
          {...register(`parts.${index}.id`)}
        />
        <NativeSelectField
          label={t('circuitPartKind')}
          {...register(`parts.${index}.kind`)}
        >
          {circuitFormKinds.map((kind) => (
            <option key={kind} value={kind}>
              {t(`circuitKind_${kind}`)}
            </option>
          ))}
        </NativeSelectField>
        {row?.kind === 'battery' && (
          <>
            <NativeSelectField
              label={t('circuitCell')}
              {...register(`parts.${index}.cell`)}
            >
              {circuitFormCells.map((cell) => (
                <option key={cell} value={cell}>
                  {t(`circuitCell_${cell}`)}
                </option>
              ))}
            </NativeSelectField>
            <TextField
              label={t('circuitCount')}
              type="number"
              slotProps={{
                htmlInput: { min: 1, max: maxHolderCells, step: 1 },
              }}
              {...register(`parts.${index}.count`)}
            />
          </>
        )}
        {row?.kind === 'resistor' && (
          <TextField
            label={t('circuitOhms')}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            {...register(`parts.${index}.ohms`)}
          />
        )}
        {row?.kind === 'led' && (
          <NativeSelectField
            label={t('circuitColor')}
            {...register(`parts.${index}.color`)}
          >
            {ledColors.map((color) => (
              <option key={color} value={color}>
                {t(`circuitColor_${color}`)}
              </option>
            ))}
          </NativeSelectField>
        )}
        {(row?.kind === 'board' || row?.kind === 'other') && (
          <TextField
            label={t('circuitDeclaredPins')}
            slotProps={{ htmlInput: { spellCheck: false } }}
            {...register(`parts.${index}.pins`)}
          />
        )}
        <TextField
          label={t('circuitLabel')}
          slotProps={{ htmlInput: { maxLength: maxCircuitLabel } }}
          {...register(`parts.${index}.label`)}
        />
        <NativeSelectField
          label={t('circuitItem')}
          {...register(`parts.${index}.itemId`)}
        >
          <option value="">{t('circuitItemNone')}</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </NativeSelectField>
      </Box>
      <Button
        onClick={onRemove}
        startIcon={<WorkshopIcon icon="close" />}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('circuitRemovePart', { id: row?.id ?? '' })}
      </Button>
    </Stack>
  )
}

/** What the check found: always with the words « not your build ». */
function CircuitResult({ check }: { check: CircuitCheck }) {
  const { t, i18n } = useTranslation('inventory')
  const locale = resolveLocale(i18n.resolvedLanguage)
  if (check.verdict === 'refused')
    return (
      <Section title={t('circuitRefusedTitle')}>
        <Alert severity="info">
          <CircuitRefusal
            codes={check.refusals.map(({ code }) => code)}
            sources={circuitRefusedSources(check)}
          />
        </Alert>
      </Section>
    )
  const { problems, warnings } = circuitIssueGroups(check)
  const text = (issue: CircuitCheck['issues'][number]) =>
    t(
      `circuitIssue_${issue.code}`,
      circuitIssueValues(issue, ledCurrentLimitMa),
    )
  return (
    <Section title={t('circuitResult')}>
      <Typography>{t(`circuitVerdict_${check.verdict}`)}</Typography>
      {[
        { title: t('circuitProblems'), list: problems, warning: true },
        { title: t('circuitWarnings'), list: warnings, warning: false },
      ].map(
        ({ title, list, warning }) =>
          list.length > 0 && (
            <Stack key={title} spacing={1}>
              <Typography
                component="h3"
                variant="subtitle1"
                color={warning ? 'warning.main' : undefined}
              >
                {title}
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 5, display: 'grid', gap: 1 }}>
                {list.map((issue, index) => (
                  <Typography key={index} component="li">
                    {text(issue)}
                  </Typography>
                ))}
              </Box>
            </Stack>
          ),
      )}
      <Stack spacing={1}>
        <Typography component="h3" variant="subtitle1">
          {t('circuitMaterials')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t('circuitMaterialsHelp')}
        </Typography>
        <Stack
          component="ul"
          spacing={1}
          sx={{ m: 0, p: 0, listStyle: 'none' }}
        >
          {check.materials.map((line, index) => (
            <Stack
              key={index}
              component="li"
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <Typography component="span" sx={{ fontFamily: monoFontFamily }}>
                {line.name ??
                  t('circuitMaterialLine', {
                    kind: t(`circuitKind_${line.kind}`),
                    parts: line.parts.join(', '),
                  })}
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                color={circuitMaterialWarns(line.status) ? 'warning' : 'info'}
                label={t(`circuitMaterial_${line.status}`, {
                  shortage: line.shortage,
                })}
                sx={{ fontFamily: monoFontFamily, borderRadius: 1 }}
              />
            </Stack>
          ))}
        </Stack>
      </Stack>
      <Typography component="strong" sx={{ fontWeight: 600 }}>
        {circuitDisclaimer[locale]}
      </Typography>
    </Section>
  )
}

/**
 * « Vérifier mon schéma » (ADR 0006, T9): a structured description of a
 * diagram, its parts and its connections, checked by the API without the
 * assistant. No drawing: the simulators open on their official sites.
 * The words « the tool checked the diagram, not your build » stay on the
 * page, next to any result.
 */
export function CircuitCheckPage({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation(['inventory', 'errors'])
  const locale = resolveLocale(i18n.resolvedLanguage)
  const client = useApiClient()
  const partsId = useId()
  const linksId = useId()
  const [invalid, setInvalid] = useState(false)
  const form = useForm<Values>({
    defaultValues: { parts: [], links: [], build: '', note: '' },
  })
  const parts = useFieldArray({ control: form.control, name: 'parts' })
  const links = useFieldArray({ control: form.control, name: 'links' })
  const rows = useWatch({ control: form.control, name: 'parts' })
  const items = useQuery({
    // Apart from the searches of the bill selector, under the same prefix.
    queryKey: [...inventoryPickerKey(profile.id), { category: 'ELECTRONICS' }],
    queryFn: ({ signal }) =>
      client.listInventory(1, { category: 'ELECTRONICS' }, signal),
    retry: false,
  })
  const check = useMutation({
    mutationFn: (netlist: CircuitNetlistInput) => client.checkCircuit(netlist),
  })
  useEffect(() => {
    document.title = t('circuitTitle')
  }, [t])
  const pins = circuitPinChoices(rows).map(({ value, part, pin }) => ({
    value,
    label: t('circuitPinOption', { part, pin }),
  }))
  const gate = check.isError ? errorCode(check.error) : null
  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <Button
        component={RouterLink}
        to="/workshop/inventory"
        startIcon={<WorkshopIcon icon="previous" />}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('title')}
      </Button>
      <PageHeading
        eyebrow={t('circuitEyebrow')}
        title={t('circuitTitle')}
        summary={t('circuitSummary')}
      />
      <Typography color="text.secondary">{t('circuitSources')}</Typography>
      <CircuitStopRule />
      <Stack
        component="form"
        noValidate
        spacing={4}
        onSubmit={form.handleSubmit((values) => {
          // One way to validate: the schema of the API, its issues on the
          // names of the parts shown next to them.
          const netlist = netlistOf(values)
          const parsed = circuitNetlistSchema.safeParse(netlist)
          form.clearErrors()
          setInvalid(!parsed.success)
          if (parsed.success) {
            if (!check.isPending) check.mutate(netlist)
            return
          }
          for (const [index, key] of circuitPartIdErrors(
            values,
            parsed.error.issues,
          ))
            form.setError(`parts.${index}.id`, { message: t(key) })
        })}
      >
        <Section title={t('circuitParts')}>
          <Typography id={partsId} color="text.secondary">
            {t('circuitPartsHelp')}
          </Typography>
          {parts.fields.length === 0 && (
            <Typography color="text.secondary">
              {t('circuitPartsEmpty')}
            </Typography>
          )}
          <Stack
            component="ul"
            aria-labelledby={partsId}
            spacing={2}
            sx={{ m: 0, p: 0 }}
          >
            {parts.fields.map((field, index) => (
              <PartFields
                key={field.id}
                index={index}
                control={form.control}
                register={form.register}
                errors={form.formState.errors.parts?.[index]?.id?.message}
                items={items.data?.entries ?? []}
                onRemove={() => parts.remove(index)}
              />
            ))}
          </Stack>
          <Button
            variant="outlined"
            startIcon={<WorkshopIcon icon="add" />}
            disabled={parts.fields.length >= maxCircuitParts}
            onClick={() =>
              parts.append(newCircuitPart('battery', form.getValues('parts')))
            }
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('circuitAddPart')}
          </Button>
        </Section>
        <Section title={t('circuitLinks')}>
          <Typography id={linksId} color="text.secondary">
            {t('circuitLinksHelp')}
          </Typography>
          {links.fields.length === 0 && (
            <Typography color="text.secondary">
              {t('circuitLinksEmpty')}
            </Typography>
          )}
          <Stack
            component="ol"
            aria-labelledby={linksId}
            spacing={2}
            sx={{ m: 0, pl: 3 }}
          >
            {links.fields.map((field, index) => (
              <Box
                key={field.id}
                component="li"
                sx={{
                  display: 'grid',
                  gap: 2,
                  alignItems: 'center',
                  gridTemplateColumns: {
                    sm: 'minmax(0, 1fr) minmax(0, 1fr) auto',
                  },
                }}
              >
                {(['from', 'to'] as const).map((end) => (
                  <NativeSelectField
                    key={end}
                    label={t(
                      end === 'from' ? 'circuitLinkFrom' : 'circuitLinkTo',
                    )}
                    {...form.register(`links.${index}.${end}`)}
                  >
                    <option value="">{t('circuitPinChoose')}</option>
                    {pins.map((pin) => (
                      <option key={pin.value} value={pin.value}>
                        {pin.label}
                      </option>
                    ))}
                  </NativeSelectField>
                ))}
                <IconButton
                  aria-label={t('circuitRemoveLink', { number: index + 1 })}
                  onClick={() => links.remove(index)}
                >
                  <WorkshopIcon icon="close" />
                </IconButton>
              </Box>
            ))}
          </Stack>
          <Button
            variant="outlined"
            startIcon={<WorkshopIcon icon="add" />}
            disabled={links.fields.length >= maxCircuitNets * 2}
            onClick={() => links.append({ from: '', to: '' })}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t('circuitAddLink')}
          </Button>
        </Section>
        <Box
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { md: 'minmax(0, 1fr) minmax(0, 2fr)' },
          }}
        >
          <NativeSelectField
            label={t('circuitBuild')}
            {...form.register('build')}
          >
            <option value="">{t('circuitBuild_none')}</option>
            {circuitFormBuilds.map((build) => (
              <option key={build} value={build}>
                {t(`circuitBuild_${build}`)}
              </option>
            ))}
          </NativeSelectField>
          <TextField
            label={t('circuitNote')}
            multiline
            minRows={2}
            slotProps={{ htmlInput: { maxLength: maxCircuitNote } }}
            {...form.register('note')}
          />
        </Box>
        {invalid && (
          <Typography role="alert" color="error.main">
            {t('circuitInvalid')}
          </Typography>
        )}
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap' }}
        >
          <Button
            type="submit"
            variant="contained"
            disabled={check.isPending || parts.fields.length === 0}
            startIcon={<WorkshopIcon icon="check" />}
          >
            {t(check.isPending ? 'circuitChecking' : 'circuitCheck')}
          </Button>
          <Typography sx={{ fontWeight: 600 }}>
            {circuitDisclaimer[locale]}
          </Typography>
        </Stack>
      </Stack>
      <Box aria-live="polite">
        {gate === 'LESSON_REQUIRED' && (
          <CircuitLessonAlert
            path={requiredLessonPath(check.error, circuitLessonPaths)}
          />
        )}
        {gate === 'TOO_YOUNG' && (
          <Alert severity="info">
            {t('circuitTooYoung', { minAge: circuitMinAge })}
          </Alert>
        )}
        {gate && gate !== 'LESSON_REQUIRED' && gate !== 'TOO_YOUNG' && (
          <Typography role="alert" color="error.main">
            {t(`errors:${gate}`)}
          </Typography>
        )}
        {check.data && <CircuitResult check={check.data} />}
      </Box>
      <Section title={t('circuitSimulators')}>
        <Typography color="text.secondary">
          {t('circuitSimulatorsHelp')}
        </Typography>
        <SimulatorLinks />
      </Section>
    </Stack>
  )
}
