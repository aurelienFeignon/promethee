import { useState } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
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
  circuitRefusalText,
  circuitRefusedSources,
  circuitSimulators,
  errorCode,
  ledColors,
  ledCurrentLimitMa,
  maxCircuitLabel,
  maxCircuitNets,
  maxCircuitNote,
  maxCircuitParts,
  netlistOf,
  newCircuitPart,
  requiredLessonPath,
} from '@promethee/api-client'
import type {
  CircuitCheck,
  CircuitFormValues,
  CircuitLinkRow,
  CircuitPartIdError,
  CircuitPartRow,
} from '@promethee/api-client'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Field,
  MetaLabel,
  Message,
  Overline,
  Panel,
  RaisedItem,
  RequestError,
  SectionTitle,
  Text,
  Title,
} from '../components/ui'
import { PathButton } from '../components/PathButton'
import { useCircuitCheck, useCircuitItems } from '../circuit/queries'
import { openPage } from '../links'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { monoText, space, usePalette } from '../theme'

/**
 * What to do if a part heats, smells, smokes or a cell leaks: the rule of
 * the lessons, word for word, always in sight next to the check.
 */
export function CircuitStopRule() {
  const { t } = useTranslation('inventory')
  return <Body strong>{t('circuitStopRule')}</Body>
}

/** One part of the diagram: its name, its kind, its value, its item. */
function PartFields({
  row,
  error,
  items,
  disabled,
  onChange,
  onRemove,
}: {
  row: CircuitPartRow
  error: string | undefined
  items: readonly { id: string; name: string }[]
  disabled: boolean
  onChange: (fields: Partial<CircuitPartRow>) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('inventory')
  return (
    <RaisedItem>
      <Field
        label={t('circuitPartId')}
        value={row.id}
        error={error}
        maxLength={12}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!disabled}
        onChangeText={(id) => onChange({ id })}
      />
      <ChipGroup label={t('circuitPartKind')}>
        {circuitFormKinds.map((kind) => (
          <Chip
            key={kind}
            label={t(`circuitKind_${kind}`)}
            checked={row.kind === kind}
            disabled={disabled}
            onPress={() => onChange({ kind })}
          />
        ))}
      </ChipGroup>
      {row.kind === 'battery' && (
        <>
          <ChipGroup label={t('circuitCell')}>
            {circuitFormCells.map((cell) => (
              <Chip
                key={cell}
                label={t(`circuitCell_${cell}`)}
                checked={row.cell === cell}
                disabled={disabled}
                onPress={() => onChange({ cell })}
              />
            ))}
          </ChipGroup>
          <Field
            label={t('circuitCount')}
            value={row.count}
            keyboardType="number-pad"
            editable={!disabled}
            onChangeText={(count) => onChange({ count })}
          />
        </>
      )}
      {row.kind === 'resistor' && (
        <Field
          label={t('circuitOhms')}
          value={row.ohms}
          keyboardType="decimal-pad"
          editable={!disabled}
          onChangeText={(ohms) => onChange({ ohms })}
        />
      )}
      {row.kind === 'led' && (
        <ChipGroup label={t('circuitColor')}>
          {ledColors.map((color) => (
            <Chip
              key={color}
              label={t(`circuitColor_${color}`)}
              checked={row.color === color}
              disabled={disabled}
              onPress={() => onChange({ color })}
            />
          ))}
        </ChipGroup>
      )}
      {(row.kind === 'board' || row.kind === 'other') && (
        <Field
          label={t('circuitDeclaredPins')}
          value={row.pins}
          autoCorrect={false}
          autoCapitalize="none"
          editable={!disabled}
          onChangeText={(pins) => onChange({ pins })}
        />
      )}
      <Field
        label={t('circuitLabel')}
        value={row.label}
        maxLength={maxCircuitLabel}
        editable={!disabled}
        onChangeText={(label) => onChange({ label })}
      />
      <ChipGroup label={t('circuitItem')}>
        {[{ id: '', name: t('circuitItemNone') }, ...items].map((item) => (
          <Chip
            key={item.id}
            label={item.name}
            checked={row.itemId === item.id}
            disabled={disabled}
            onPress={() => onChange({ itemId: item.id })}
          />
        ))}
      </ChipGroup>
      <Button
        variant="text"
        label={t('circuitRemovePart', { id: row.id })}
        disabled={disabled}
        onPress={onRemove}
      />
    </RaisedItem>
  )
}

/** One connection: two pins, each chosen among those of the parts. */
function LinkFields({
  link,
  number,
  pins,
  disabled,
  onChange,
  onRemove,
}: {
  link: CircuitLinkRow
  number: number
  pins: readonly { value: string; label: string }[]
  disabled: boolean
  onChange: (fields: Partial<CircuitLinkRow>) => void
  onRemove: () => void
}) {
  const { t } = useTranslation('inventory')
  return (
    <RaisedItem>
      <Title size="small">{`${number}.`}</Title>
      {(['from', 'to'] as const).map((end) => (
        <ChipGroup
          key={end}
          label={t(end === 'from' ? 'circuitLinkFrom' : 'circuitLinkTo')}
        >
          {pins.length === 0 && <Body muted>{t('circuitPinChoose')}</Body>}
          {pins.map((pin) => (
            <Chip
              key={pin.value}
              label={pin.label}
              checked={link[end] === pin.value}
              disabled={disabled}
              onPress={() => onChange({ [end]: pin.value })}
            />
          ))}
        </ChipGroup>
      ))}
      <Button
        variant="text"
        label={t('circuitRemoveLink', { number })}
        disabled={disabled}
        onPress={onRemove}
      />
    </RaisedItem>
  )
}

/** What the check found: always with the words « not your build ». */
function CircuitResult({
  check,
  server,
  navigate,
}: {
  check: CircuitCheck
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation('inventory')
  const locale = useLanguage()
  const palette = usePalette()
  if (check.verdict === 'refused') {
    const sources = circuitRefusedSources(check)
    const codes = check.refusals.map(({ code }) => code)
    return (
      <Panel>
        <SectionTitle>{t('circuitRefusedTitle')}</SectionTitle>
        <Message>
          {circuitRefusalText(codes, locale)}
          {codes.includes('several-sources') &&
            sources.length > 0 &&
            `\n\n${t('circuitIssue_two-sources', { parts: sources.join(', ') })}`}
        </Message>
        <PathButton
          path={circuitLessonPaths[0]!}
          label={t('circuitLessonLink')}
          server={server}
          navigate={navigate}
        />
      </Panel>
    )
  }
  const { problems, warnings } = circuitIssueGroups(check)
  return (
    <Panel>
      <SectionTitle>{t('circuitResult')}</SectionTitle>
      <Body>{t(`circuitVerdict_${check.verdict}`)}</Body>
      {[
        { title: t('circuitProblems'), list: problems, warning: true },
        { title: t('circuitWarnings'), list: warnings, warning: false },
      ].map(
        ({ title, list, warning }) =>
          list.length > 0 && (
            <View key={title} style={{ gap: space(2) }}>
              <Title size="small" tone={warning ? 'warning' : 'text'}>
                {title}
              </Title>
              {list.map((issue, index) => (
                <Body key={index}>
                  {`• ${t(
                    `circuitIssue_${issue.code}`,
                    circuitIssueValues(issue, ledCurrentLimitMa),
                  )}`}
                </Body>
              ))}
            </View>
          ),
      )}
      <Title size="small">{t('circuitMaterials')}</Title>
      <Body muted>{t('circuitMaterialsHelp')}</Body>
      {check.materials.map((line, index) => (
        <View key={index} accessible style={{ gap: space(1) }}>
          <Text style={{ ...monoText, color: palette.text, fontSize: 16 }}>
            {line.name ??
              t('circuitMaterialLine', {
                kind: t(`circuitKind_${line.kind}`),
                parts: line.parts.join(', '),
              })}
          </Text>
          <MetaLabel
            tone={circuitMaterialWarns(line.status) ? 'warning' : 'info'}
          >
            {t(`circuitMaterial_${line.status}`, { shortage: line.shortage })}
          </MetaLabel>
        </View>
      ))}
      <Body strong>{circuitDisclaimer[locale]}</Body>
    </Panel>
  )
}

/**
 * Why the API did not check the diagram: its lessons first, with a link
 * to the missing one, the age of the check, or the error of the request.
 */
function CircuitGate({
  error,
  server,
  navigate,
}: {
  error: unknown
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation('inventory')
  switch (errorCode(error)) {
    case 'LESSON_REQUIRED':
      return (
        <Panel>
          <Message>{t('circuitLessonRequired')}</Message>
          <PathButton
            path={
              requiredLessonPath(error, circuitLessonPaths) ??
              circuitLessonPaths[0]!
            }
            label={t('circuitLessonOpen')}
            server={server}
            navigate={navigate}
          />
        </Panel>
      )
    case 'TOO_YOUNG':
      return (
        <Message>{t('circuitTooYoung', { minAge: circuitMinAge })}</Message>
      )
    default:
      return <RequestError error={error} />
  }
}

const emptyValues: CircuitFormValues = {
  parts: [],
  links: [],
  build: '',
  note: '',
}

/** The list with the row at `index` changed by `fields`. */
const editList = <Row,>(
  list: readonly Row[],
  index: number,
  fields: Partial<Row>,
) => list.map((row, at) => (at === index ? { ...row, ...fields } : row))

/** The list without the row at `index`. */
const dropAt = <Row,>(list: readonly Row[], index: number) =>
  list.filter((_row, at) => at !== index)

/**
 * « Vérifier mon schéma » (ADR 0006, T9), as the page of the site: the
 * parts and their connections described in fields, without a drawing,
 * checked by the API without the assistant. A child gets the check from
 * 11 years old, once its lessons are done and their quiz passed: the API
 * decides, the screen shows its answer. The rule of the lessons and the
 * words « the tool checked the diagram, not your build » stay in sight.
 * The simulators open on their official sites, in the browser.
 */
export function CircuitScreen({
  learner,
  server,
  navigate,
}: {
  learner: Learner
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation(['inventory', 'mobile'])
  const locale = useLanguage()
  const items = useCircuitItems(learner)
  const check = useCircuitCheck(learner)
  const [values, setValues] = useState(emptyValues)
  // The issues of the last refused form, by row of a part, as keys: they
  // are translated when shown, in the language of the moment. Null once
  // the form is valid.
  const [errors, setErrors] = useState<ReadonlyMap<
    number,
    CircuitPartIdError
  > | null>(null)
  const busy = check.busy
  const pins = circuitPinChoices(values.parts).map(({ value, part, pin }) => ({
    value,
    label: t('circuitPinOption', { part, pin }),
  }))
  const submit = () => {
    // One way to validate: the schema of the API, its issues on the names
    // of the parts shown next to them.
    const netlist = netlistOf(values)
    const parsed = circuitNetlistSchema.safeParse(netlist)
    if (parsed.success) {
      setErrors(null)
      check.run(netlist)
    } else setErrors(circuitPartIdErrors(values, parsed.error.issues))
  }
  const idError = (index: number) => {
    const key = errors?.get(index)
    return key && t(key)
  }
  return (
    <>
      <Button
        variant="text"
        label={t('title')}
        onPress={() => navigate({ name: 'inventory' })}
      />
      <View style={{ gap: space(2) }}>
        <Overline header>{t('circuitEyebrow')}</Overline>
        <Body muted>{t('circuitSummary')}</Body>
      </View>
      <Body muted>{t('circuitSources')}</Body>
      <CircuitStopRule />
      <Panel>
        <SectionTitle>{t('circuitParts')}</SectionTitle>
        <Body muted>{t('circuitPartsHelp')}</Body>
        {values.parts.length === 0 && (
          <Body muted>{t('circuitPartsEmpty')}</Body>
        )}
        {values.parts.map((row, index) => (
          <PartFields
            // Every field is controlled: a row is its place in the list.
            key={index}
            row={row}
            error={idError(index)}
            items={items.data?.entries ?? []}
            disabled={busy}
            onChange={(fields) =>
              setValues((current) => ({
                ...current,
                parts: editList(current.parts, index, fields),
              }))
            }
            onRemove={() => {
              // The rows move: their names are checked again on the next try.
              setErrors((current) => current && new Map())
              setValues((current) => ({
                ...current,
                parts: dropAt(current.parts, index),
              }))
            }}
          />
        ))}
        <Button
          variant="outlined"
          label={t('circuitAddPart')}
          disabled={busy || values.parts.length >= maxCircuitParts}
          onPress={() =>
            setValues((current) => ({
              ...current,
              parts: [
                ...current.parts,
                newCircuitPart('battery', current.parts),
              ],
            }))
          }
        />
      </Panel>
      <Panel>
        <SectionTitle>{t('circuitLinks')}</SectionTitle>
        <Body muted>{t('circuitLinksHelp')}</Body>
        {values.links.length === 0 && (
          <Body muted>{t('circuitLinksEmpty')}</Body>
        )}
        {values.links.map((link, index) => (
          <LinkFields
            key={index}
            link={link}
            number={index + 1}
            pins={pins}
            disabled={busy}
            onChange={(fields) =>
              setValues((current) => ({
                ...current,
                links: editList(current.links, index, fields),
              }))
            }
            onRemove={() =>
              setValues((current) => ({
                ...current,
                links: dropAt(current.links, index),
              }))
            }
          />
        ))}
        <Button
          variant="outlined"
          label={t('circuitAddLink')}
          disabled={busy || values.links.length >= maxCircuitNets * 2}
          onPress={() =>
            setValues((current) => ({
              ...current,
              links: [...current.links, { from: '', to: '' }],
            }))
          }
        />
      </Panel>
      <Panel>
        <ChipGroup label={t('circuitBuild')}>
          {(['', ...circuitFormBuilds] as const).map((build) => (
            <Chip
              key={build}
              label={t(build ? `circuitBuild_${build}` : 'circuitBuild_none')}
              checked={values.build === build}
              disabled={busy}
              onPress={() => setValues((current) => ({ ...current, build }))}
            />
          ))}
        </ChipGroup>
        <Field
          label={t('circuitNote')}
          value={values.note}
          multiline
          maxLength={maxCircuitNote}
          editable={!busy}
          onChangeText={(note) =>
            setValues((current) => ({ ...current, note }))
          }
        />
        {errors && <Message tone="error">{t('circuitInvalid')}</Message>}
        <Button
          label={t(busy ? 'circuitChecking' : 'circuitCheck')}
          disabled={busy || values.parts.length === 0}
          onPress={submit}
        />
        <Body strong>{circuitDisclaimer[locale]}</Body>
      </Panel>
      {check.isError && (
        <CircuitGate error={check.error} server={server} navigate={navigate} />
      )}
      {check.data && (
        <CircuitResult check={check.data} server={server} navigate={navigate} />
      )}
      <Panel>
        <SectionTitle>{t('circuitSimulators')}</SectionTitle>
        <Body muted>{t('circuitSimulatorsHelp')}</Body>
        {(['circuitjs', 'makecode'] as const).map((name) => (
          <Button
            key={name}
            variant="text"
            label={t(
              name === 'circuitjs'
                ? 'circuitOpenCircuitjs'
                : 'circuitOpenMakecode',
            )}
            hint={t('mobile:keysOnSiteHint')}
            onPress={() => openPage(circuitSimulators[name])}
          />
        ))}
      </Panel>
    </>
  )
}
