import { useState } from 'react'
import { Share, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  errorCode,
  printLessonPaths,
  printSlipPath,
} from '@promethee/api-client'
import type { PrintLaunch, PrintSlip, Profile } from '@promethee/api-client'
import { printSlipSheet } from '@promethee/api-client/print-slip-sheet'
import { ParentCodeField } from '../components/ParentCodeField'
import { SheetList } from '../components/Sheet'
import {
  Body,
  Button,
  Chip,
  ChipGroup,
  Message,
  Overline,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Title,
} from '../components/ui'
import { openPage } from '../links'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'
import { routeOfPath } from '../navigation'
import type { Navigate } from '../navigation'
import { useChildren, usePrintLaunch, usePrintSlip } from '../print/queries'
import { printSlipText } from '../print/slip'
import type { CheckedSlip } from '../print/slip'
import { space } from '../theme'

/** The verdict of the two checks of T7, by the API on the file. */
function Checks({ check }: { check: PrintSlip['check'] }) {
  const { t } = useTranslation('library')
  if (!check.ok)
    return (
      <Message tone="error">
        {t(
          [
            `printCheck_${check.code}`,
            `templateCheck_${check.code}`,
            'printCheck_other',
          ],
          'size' in check
            ? { x: check.size[0], y: check.size[1], z: check.size[2] }
            : {},
        )}
      </Message>
    )
  const [x, y, z] = check.size
  return (
    <Panel>
      <SectionTitle>{t('templateChecks')}</SectionTitle>
      <Body>{t('templateCheckManifold')}</Body>
      <Body>{t('templateCheckBed', { x, y, z })}</Body>
      <Body muted>{t('printChecksLimit')}</Body>
    </Panel>
  )
}

/**
 * The slip leaves the app by the share of the phone, as text; it prints
 * on the site, in the browser. Nothing goes to the printer.
 */
function ShareSlip({
  slip,
  adult,
  server,
}: {
  slip: CheckedSlip
  adult: boolean
  server: string
}) {
  const { t } = useTranslation(['mobile', 'library'])
  const locale = useLanguage()
  const [failed, setFailed] = useState(false)
  const url = `${server}${printSlipPath(slip.artifact.id)}`
  const title = `${t('library:printEyebrow')} · ${slip.artifact.filename}`
  return (
    <Panel>
      <Button
        label={t('printShare')}
        onPress={() => {
          setFailed(false)
          Share.share({
            title,
            message: printSlipText({ t, locale, slip, adult, url }),
          }).catch(() => setFailed(true))
        }}
      />
      {failed && <Message tone="error">{t('printShareFailed')}</Message>}
      <Button
        variant="outlined"
        label={t('printOnSite')}
        hint={t('keysOnSiteHint')}
        onPress={() => openPage(url)}
      />
      <Body muted>{t('printOnSiteHelp')}</Body>
    </Panel>
  )
}

/**
 * « Qui a lancé l’impression ? », as on the site: the adult notes it
 * started the print on the printer's screen. On the child's account, its
 * parent code; on its own, a tick and the child. The child can never say
 * it in its place, and the app sends nothing to the printer.
 */
function LaunchRecord({
  learner,
  artifactId,
  adult,
}: {
  learner: Learner
  artifactId: string
  adult: boolean
}) {
  const { t } = useTranslation('library')
  const children = useChildren(learner, adult)
  const launch = usePrintLaunch(learner, artifactId)
  const [childId, setChildId] = useState('')
  const [ticked, setTicked] = useState(false)
  const [code, setCode] = useState('')
  const [recorded, setRecorded] = useState<PrintLaunch | null>(null)
  const chosen = childId || children.data?.[0]?.id || ''
  const ready = adult ? ticked && chosen !== '' : code !== ''
  const label = t('printLaunchRecord')
  return (
    <Panel>
      <SectionTitle>{t('printLaunchTitle')}</SectionTitle>
      <Body>{t('printLaunchHelp')}</Body>
      {adult ? (
        <>
          <QueryState query={children} loadingText={t('printLaunchTitle')} />
          {children.data?.length === 0 && (
            <Body muted>{t('printLaunchNoChild')}</Body>
          )}
          {children.data && children.data.length > 1 && (
            <ChipGroup label={t('printLaunchChildLabel')}>
              {children.data.map((child) => (
                <Chip
                  key={child.id}
                  label={child.displayName}
                  checked={child.id === chosen}
                  onPress={() => setChildId(child.id)}
                />
              ))}
            </ChipGroup>
          )}
          {chosen !== '' && (
            <Chip
              role="checkbox"
              label={t('printLaunchAdult')}
              checked={ticked}
              onPress={() => setTicked(!ticked)}
            />
          )}
        </>
      ) : (
        <>
          <Body>{t('printLaunchChild')}</Body>
          <ParentCodeField
            label={t('templateParentCode')}
            value={code}
            onChangeText={setCode}
            editable={!launch.busy}
          />
        </>
      )}
      {launch.isError && <RequestError error={launch.error} />}
      {recorded && (
        <Message tone="success">
          {t('printLaunchRecorded', {
            adult: recorded.adult,
            name: recorded.filename,
          })}
        </Message>
      )}
      <Button
        variant="outlined"
        label={label}
        disabled={!ready || launch.busy}
        onPress={() => {
          setRecorded(null)
          // The code lives in the field until it is sent, then nowhere.
          const target = adult ? { childId: chosen } : { parentCode: code }
          setCode('')
          launch.record(target, (entry) => {
            setRecorded(entry)
            setTicked(false)
          })
        }}
      />
    </Panel>
  )
}

/** Where the lessons a child must do first lead: the lesson screen. */
function LessonsRequired({
  error,
  navigate,
}: {
  error: unknown
  navigate: Navigate
}) {
  const { t } = useTranslation('library')
  const params = error instanceof ApiError ? error.params : undefined
  // Only a page of the lessons the slip asks for.
  const path = printLessonPaths.find((known) => known === params?.path)
  const route = path && routeOfPath(path)
  return (
    <>
      <Title size="large">{t('printLessonTitle')}</Title>
      <Message>{t('printLessonRequired')}</Message>
      {route && (
        <Button
          variant="text"
          label={t('printLessonOpen')}
          onPress={() => navigate(route)}
        />
      )}
    </>
  )
}

/**
 * The print slip of a library file (ADR 0006, T8), as the page of the
 * site: the verdict of the two checks, the four settings the lessons
 * teach, the role of the adult, the checklist in its four moments and the
 * USB stick procedure, quoted word for word. The API shows it to a child
 * once its lessons are done and their quiz passed. Shared as text, it
 * prints on the site: Prométhée sends nothing to the printer.
 */
export function PrintSlipScreen({
  learner,
  profile,
  artifactId,
  server,
  navigate,
}: {
  learner: Learner
  profile: Profile
  artifactId: string
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation('library')
  const locale = useLanguage()
  const slip = usePrintSlip(learner, artifactId)
  const adult = profile.role === 'PARENT'
  const back = (
    <Button
      variant="text"
      label={t('templateBack')}
      onPress={() => navigate({ name: 'library' })}
    />
  )
  if (slip.isError && errorCode(slip.error) === 'LESSON_REQUIRED')
    return (
      <>
        <LessonsRequired error={slip.error} navigate={navigate} />
        {back}
      </>
    )
  if (!slip.data)
    return (
      <>
        <QueryState query={slip} loadingText={t('printLoading')} />
        {back}
      </>
    )
  const { artifact, check } = slip.data
  return (
    <>
      <View style={{ gap: space(2) }}>
        <Overline header>{t('printEyebrow')}</Overline>
        <Title size="large">{artifact.filename}</Title>
        <Body muted>{t('printSummary')}</Body>
      </View>
      <Checks check={check} />
      {check.ok && (
        <>
          <ShareSlip slip={{ artifact, check }} adult={adult} server={server} />
          <Panel>
            <SectionTitle>{t('printSettings')}</SectionTitle>
            <Body muted>{t('printSettingsHelp')}</Body>
            {printSlipSheet.settings.map(({ id, quotes }) => (
              <View key={id} style={{ gap: space(2) }}>
                <Title size="small">{t(`printSetting_${id}`)}</Title>
                <SheetList items={quotes} locale={locale} ordered={false} />
              </View>
            ))}
          </Panel>
          <Panel>
            <SectionTitle>{t('printAdult')}</SectionTitle>
            <SheetList
              items={printSlipSheet.adult}
              locale={locale}
              ordered={false}
            />
          </Panel>
          <Panel>
            <SectionTitle tone="warning">
              {t(adult ? 'printChecklist_adult' : 'printChecklist')}
            </SectionTitle>
            {printSlipSheet.checklist.map(({ id, quotes }) => (
              <View key={id} style={{ gap: space(2) }}>
                <Title size="small">{t(`printMoment_${id}`)}</Title>
                <SheetList items={quotes} locale={locale} ordered={false} />
              </View>
            ))}
          </Panel>
          <Panel>
            <SectionTitle>{t('printUsb')}</SectionTitle>
            <SheetList items={printSlipSheet.usb} locale={locale} />
          </Panel>
          <LaunchRecord
            learner={learner}
            artifactId={artifact.id}
            adult={adult}
          />
        </>
      )}
      {back}
    </>
  )
}
