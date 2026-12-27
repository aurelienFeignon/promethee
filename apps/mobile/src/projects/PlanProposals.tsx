import { useState } from 'react'
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  lessonPath,
  maxParentCodeInput,
  proposalNeedsAdult,
  stopRuleOf,
  toggledSteps,
} from '@promethee/api-client'
import type {
  PlanProposal,
  PlanStep,
  ProjectTask,
  TaskLesson,
} from '@promethee/api-client'
import {
  Body,
  Button,
  Choice,
  Field,
  Message,
  MetaLabel,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  Title,
} from '../components/ui'
import type { Learner } from '../learning/queries'
import { radius, space, usePalette } from '../theme'
import { useProposalDecision } from './queries'
import type { PlanProposalsQuery } from './queries'

/** Opens a lesson linked to a step or a task, on the lesson screen. */
export type OpenLesson = (path: string) => void

/** A raised item of a card: a step of a proposal, a task of the board. */
export function RaisedItem({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <View
      style={{
        gap: space(3),
        padding: space(3),
        borderWidth: 1,
        borderRadius: radius.inset,
        borderColor: palette.outline,
        backgroundColor: palette.raised,
      }}
    >
      {children}
    </View>
  )
}

/**
 * The mode of a step or a task, always written (T6): « Je fais seul »
 * neutral, since it is no validation, « Avec un adulte… » in warning.
 */
export function ModeLabel({ mode }: { mode: NonNullable<PlanStep['mode']> }) {
  const { t } = useTranslation('projects')
  return (
    <MetaLabel tone={mode === 'SOLO' ? undefined : 'warning'}>
      {t(`mode_${mode}`)}
    </MetaLabel>
  )
}

/** The stop rule of a step or a task, by its mode (`stopRuleOf`). */
export function StopRule({
  step,
}: {
  step: Pick<ProjectTask, 'mode' | 'lesson'>
}) {
  const { t } = useTranslation('projects')
  const rule = stopRuleOf(step)
  return rule && <Message live={false}>{t(rule)}</Message>
}

/**
 * The lesson linked to a step: « Apprendre d’abord » until it is done,
 * opened on the lesson screen of the app.
 */
export function LessonLink({
  lesson,
  openLesson,
}: {
  lesson: TaskLesson
  openLesson: OpenLesson
}) {
  const { t } = useTranslation('projects')
  return (
    <Button
      variant="text"
      label={t(lesson.completed ? 'lessonDone' : 'learnFirst', {
        title: lesson.title,
      })}
      onPress={() => openLesson(lessonPath(lesson))}
    />
  )
}

function ProposalStep({
  step,
  number,
  checked,
  onChange,
  disabled,
  openLesson,
}: {
  step: PlanStep
  /** Its place in the proposal, from 1. */
  number: number
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
  openLesson: OpenLesson
}) {
  const { t } = useTranslation('projects')
  const refused = step.hazard !== null
  return (
    <RaisedItem>
      <Choice
        role="checkbox"
        label={t('proposalStep', { title: step.title })}
        badge={String(number)}
        checked={checked}
        // A step the workshop refuses is never ticked.
        disabled={disabled || refused}
        onPress={() => onChange(!checked)}
      />
      <ModeLabel mode={step.mode} />
      {step.phase && <Body muted>{t('taskPhase', { phase: step.phase })}</Body>}
      {step.adultRequired && !refused && (
        <Body muted>{t('proposalAdult')}</Body>
      )}
      {step.description && !refused && <Body muted>{step.description}</Body>}
      {step.hazard && (
        <Message tone="warning" live={false}>
          {t(`proposalHazard_${step.hazard}`)}
        </Message>
      )}
      {!refused && <StopRule step={step} />}
      {step.lesson && (
        <LessonLink lesson={step.lesson} openLesson={openLesson} />
      )}
    </RaisedItem>
  )
}

/**
 * One proposal of the assistant, decided all at once (ADR 0006, T6): the
 * steps ticked are added, the others refused. Nothing is ticked at first.
 * The parent code is asked once a ticked step needs the adult; it lives in
 * the field only, emptied as soon as it is sent.
 */
function ProposalCard({
  learner,
  projectId,
  proposal,
  onDecided,
  openLesson,
}: {
  learner: Learner
  projectId: string
  proposal: PlanProposal
  onDecided: (added: number | null) => void
  openLesson: OpenLesson
}) {
  const { t } = useTranslation(['projects', 'errors'])
  const decision = useProposalDecision(learner, projectId)
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set())
  const [code, setCode] = useState('')
  const busy = decision.busy
  const conflict = errorCode(decision.error) === 'CONFLICT'
  const needsAdult = proposalNeedsAdult(proposal, accepted)
  const heading = t('proposalBy', {
    name: proposal.author,
    at: new Date(proposal.createdAt),
  })
  const send = (choice: ReadonlySet<string>) => {
    const typed = choice.size > 0 ? code : ''
    setCode('')
    onDecided(null)
    decision.decide({ proposal, accepted: choice }, typed, onDecided)
  }
  const decideLabel = t(busy ? 'proposalDeciding' : 'proposalDecide')
  const dismissLabel = t('proposalDismiss')
  return (
    <Panel>
      <Title size="small">{heading}</Title>
      {proposal.steps.map((step, index) => (
        <ProposalStep
          key={step.id}
          step={step}
          number={index + 1}
          checked={accepted.has(step.id)}
          disabled={busy}
          openLesson={openLesson}
          onChange={(checked) =>
            setAccepted((current) => toggledSteps(current, step.id, checked))
          }
        />
      ))}
      {needsAdult && (
        <Field
          label={t('proposalParentCode')}
          help={t('proposalParentCodeHelp')}
          value={code}
          onChangeText={setCode}
          editable={!busy}
          secureTextEntry
          keyboardType="number-pad"
          autoComplete="off"
          importantForAutofill="no"
          autoCorrect={false}
          autoCapitalize="none"
          maxLength={maxParentCodeInput}
        />
      )}
      {conflict ? (
        <Message tone="warning">{t('proposalConflict')}</Message>
      ) : (
        decision.isError && <RequestError error={decision.error} />
      )}
      <Button
        label={decideLabel}
        accessibilityLabel={`${decideLabel} · ${heading}`}
        disabled={
          busy || conflict || accepted.size === 0 || (needsAdult && !code)
        }
        onPress={() => send(accepted)}
      />
      <Button
        variant="outlined"
        label={dismissLabel}
        accessibilityLabel={`${dismissLabel} · ${heading}`}
        disabled={busy}
        onPress={() => send(new Set())}
      />
    </Panel>
  )
}

/**
 * The card « À valider » of a project, above its tasks: the proposals of
 * the assistant waiting for the adult, or for the child on its steps « Je
 * fais seul ». Hidden while none waits, and without the network when none
 * was read: the network notice tells why.
 */
export function PlanProposals({
  learner,
  projectId,
  proposals,
  openLesson,
}: {
  learner: Learner
  projectId: string
  /** Read by the screen along with the project. */
  proposals: PlanProposalsQuery
  openLesson: OpenLesson
}) {
  const { t } = useTranslation('projects')
  const [added, setAdded] = useState<number | null>(null)
  const list = proposals.data?.proposals ?? []
  // Without the network, the notice of the app tells it already.
  const failed =
    proposals.isError && errorCode(proposals.error) !== 'NETWORK_ERROR'
  if (!list.length && added === null && !failed) return null
  return (
    <>
      <SectionTitle tone="secondary">{t('proposalsTitle')}</SectionTitle>
      {failed && (
        <QueryState query={proposals} loadingText={t('proposalsTitle')} />
      )}
      {added !== null && (
        <Message tone="success">{t('proposalAdded', { count: added })}</Message>
      )}
      {list.length > 0 && <Body muted>{t('proposalsHelp')}</Body>}
      {list.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          learner={learner}
          projectId={projectId}
          proposal={proposal}
          onDecided={setAdded}
          openLesson={openLesson}
        />
      ))}
    </>
  )
}
