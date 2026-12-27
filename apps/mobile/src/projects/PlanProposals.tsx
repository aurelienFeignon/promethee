import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  errorCode,
  proposalNeedsAdult,
  toggledSteps,
} from '@promethee/api-client'
import type { PlanProposal, PlanStep } from '@promethee/api-client'
import { ParentCodeField } from '../components/ParentCodeField'
import {
  Body,
  Button,
  Choice,
  Message,
  Panel,
  QueryState,
  RaisedItem,
  RequestError,
  SectionTitle,
  Title,
} from '../components/ui'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useProposalDecision } from './queries'
import type { PlanProposalsQuery } from './queries'
import { LessonLink, ModeLabel, StopRule } from './TaskParts'

function ProposalStep({
  step,
  number,
  checked,
  onChange,
  disabled,
  navigate,
}: {
  step: PlanStep
  /** Its place in the proposal, from 1. */
  number: number
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
  navigate: Navigate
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
      {step.lesson && <LessonLink lesson={step.lesson} navigate={navigate} />}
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
  navigate,
}: {
  learner: Learner
  projectId: string
  proposal: PlanProposal
  onDecided: (added: number | null) => void
  navigate: Navigate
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
    // The code goes only with a step ticked that needs the adult: never to
    // dismiss, nor for steps « Je fais seul ».
    const typed = proposalNeedsAdult(proposal, choice) ? code : ''
    setCode('')
    onDecided(null)
    decision.decide({ proposal, accepted: choice }, typed, onDecided)
  }
  const toggle = (stepId: string, checked: boolean) => {
    const next = toggledSteps(accepted, stepId, checked)
    setAccepted(next)
    // A code typed for a step unticked since is not kept.
    if (!proposalNeedsAdult(proposal, next)) setCode('')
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
          navigate={navigate}
          onChange={(checked) => toggle(step.id, checked)}
        />
      ))}
      {needsAdult && (
        <ParentCodeField
          label={t('proposalParentCode')}
          help={t('proposalParentCodeHelp')}
          value={code}
          onChangeText={setCode}
          editable={!busy}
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
  navigate,
}: {
  learner: Learner
  projectId: string
  /** Read by the screen along with the project. */
  proposals: PlanProposalsQuery
  navigate: Navigate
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
          navigate={navigate}
        />
      ))}
    </>
  )
}
