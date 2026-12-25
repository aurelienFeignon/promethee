import { useId, useState } from 'react'
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  ApiError,
  createApiClient,
  maxParentCodeInput,
} from '@promethee/api-client'
import type { PlanProposal, PlanStep } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { QueryState } from '../../components/QueryState'
import { SectionTitle } from '../../components/SectionTitle'
import { SurfacePanel } from '../../components/SurfacePanel'
import { raisedSx } from '../../theme'
import {
  projectBoardKey,
  TaskLessonLink,
  TaskModeChip,
  TaskStopRule,
} from './ProjectBoard'

/** Prefix of the keys of the proposals: the assistant refreshes them all. */
export const planProposalsPrefix = ['plan-proposals']

/** Key of the proposals of a project. */
export const planProposalsKey = (userId: string, projectId: string) => [
  ...planProposalsPrefix,
  userId,
  projectId,
]

/** The refusals after which the card is read again: it changed meanwhile. */
const staleCodes = new Set(['PROPOSAL_CLOSED', 'HAZARD_REFUSED', 'CONFLICT'])

const codeOf = (error: unknown) =>
  error instanceof ApiError ? error.code : null

function ProposalStep({
  step,
  checked,
  onChange,
  disabled,
}: {
  step: PlanStep
  checked: boolean
  onChange: (checked: boolean) => void
  disabled: boolean
}) {
  const { t } = useTranslation('projects')
  return (
    <Stack component="li" spacing={2} sx={{ ...raisedSx, p: 3 }}>
      <FormControlLabel
        control={
          <Checkbox
            checked={checked}
            disabled={disabled || step.hazard !== null}
            onChange={(event) => onChange(event.target.checked)}
          />
        }
        label={t('proposalStep', { title: step.title })}
        sx={{ overflowWrap: 'anywhere' }}
      />
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: 'center' }}
      >
        <TaskModeChip mode={step.mode} />
        {step.phase && (
          <Typography variant="body2" color="text.secondary">
            {t('taskPhase', { phase: step.phase })}
          </Typography>
        )}
        {step.adultRequired && step.hazard === null && (
          <Typography variant="body2" color="text.secondary">
            {t('proposalAdult')}
          </Typography>
        )}
      </Stack>
      {step.description && step.hazard === null && (
        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
          {step.description}
        </Typography>
      )}
      {step.hazard && (
        <Alert severity="warning">{t(`proposalHazard_${step.hazard}`)}</Alert>
      )}
      {step.hazard === null && <TaskStopRule step={step} />}
      {step.lesson && <TaskLessonLink lesson={step.lesson} />}
    </Stack>
  )
}

/**
 * One proposal of the assistant, decided all at once (ADR 0006, T6): the
 * steps ticked are added, the others refused. Nothing is ticked at first.
 */
function ProposalCard({
  proposal,
  decide,
  refresh,
}: {
  proposal: PlanProposal
  /** Reads the card again. */
  refresh: () => void
  decide: (
    proposal: PlanProposal,
    accepted: ReadonlySet<string>,
    parentCode: string,
  ) => Promise<number>
}) {
  const { t } = useTranslation(['projects', 'errors'])
  const id = useId()
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set())
  const [code, setCode] = useState('')
  const deciding = useMutation({
    mutationFn: (choice: ReadonlySet<string>) => decide(proposal, choice, code),
    onSettled: () => setCode(''),
    onError: (error) => {
      const code = codeOf(error)
      if (code && staleCodes.has(code)) refresh()
    },
  })
  const busy = deciding.isPending
  const conflict = codeOf(deciding.error) === 'CONFLICT'
  const needsAdult = proposal.steps.some(
    (step) => accepted.has(step.id) && step.adultRequired,
  )
  const toggle = (stepId: string, checked: boolean) =>
    setAccepted((current) => {
      const next = new Set(current)
      if (checked) next.add(stepId)
      else next.delete(stepId)
      return next
    })
  return (
    <SurfacePanel labelId={id}>
      <Stack
        component="form"
        spacing={3}
        onSubmit={(event) => {
          event.preventDefault()
          if (accepted.size > 0 && !busy) deciding.mutate(accepted)
        }}
      >
        <Typography id={id} component="h3" variant="subtitle1">
          {t('proposalBy', {
            name: proposal.author,
            at: new Date(proposal.createdAt),
          })}
        </Typography>
        <Stack
          component="ul"
          spacing={2}
          sx={{ listStyle: 'none', m: 0, p: 0 }}
        >
          {proposal.steps.map((step) => (
            <ProposalStep
              key={step.id}
              step={step}
              checked={accepted.has(step.id)}
              disabled={busy}
              onChange={(checked) => toggle(step.id, checked)}
            />
          ))}
        </Stack>
        {needsAdult && (
          <TextField
            id={`${id}-code`}
            type="password"
            label={t('proposalParentCode')}
            helperText={t('proposalParentCodeHelp')}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            required
            disabled={busy}
            autoComplete="off"
            slotProps={{
              htmlInput: {
                inputMode: 'numeric',
                maxLength: maxParentCodeInput,
              },
            }}
          />
        )}
        {conflict ? (
          <Alert severity="warning">{t('proposalConflict')}</Alert>
        ) : (
          <QueryState
            error={deciding.error}
            fetching={busy}
            retry={() => {
              if (deciding.variables) deciding.mutate(deciding.variables)
            }}
          />
        )}
        <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            type="submit"
            variant="contained"
            disabled={
              busy || conflict || accepted.size === 0 || (needsAdult && !code)
            }
          >
            {t(busy ? 'proposalDeciding' : 'proposalDecide')}
          </Button>
          <Button
            variant="outlined"
            color="inherit"
            disabled={busy}
            onClick={() => deciding.mutate(new Set())}
          >
            {t('proposalDismiss')}
          </Button>
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}

/**
 * The card « À valider » of a project: the proposals of the assistant
 * waiting for the adult, or for the child on its steps « Je fais seul ».
 * Hidden while none waits.
 */
export function PlanProposals({
  userId,
  projectId,
}: {
  userId: string
  projectId: string
}) {
  const { t, i18n } = useTranslation('projects')
  const titleId = useId()
  const queryClient = useQueryClient()
  const [added, setAdded] = useState<number | null>(null)
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const key = planProposalsKey(userId, projectId)
  const proposals = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => client.listPlanProposals(projectId, signal),
    retry: false,
  })
  async function decide(
    proposal: PlanProposal,
    accepted: ReadonlySet<string>,
    parentCode: string,
  ) {
    setAdded(null)
    const result = await client.decidePlanProposal(projectId, proposal.id, {
      steps: proposal.steps.map(({ id }) => ({ id, accept: accepted.has(id) })),
      ...(parentCode && { parentCode }),
    })
    setAdded(result.created.length)
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({
        queryKey: projectBoardKey(userId, projectId),
      }),
    ])
    return result.created.length
  }
  const list = proposals.data?.proposals ?? []
  if (!list.length && added === null && !proposals.error) return null
  return (
    <Stack component="section" spacing={3} aria-labelledby={titleId}>
      <SectionTitle id={titleId} icon="steps" tone="secondary">
        {t('proposalsTitle')}
      </SectionTitle>
      <QueryState
        error={proposals.error}
        fetching={proposals.isFetching}
        retry={() => void proposals.refetch()}
      />
      {added !== null && (
        <Alert severity="success" role="status">
          {t('proposalAdded', { count: added })}
        </Alert>
      )}
      {list.length > 0 && (
        <Typography color="text.secondary">{t('proposalsHelp')}</Typography>
      )}
      {list.map((proposal) => (
        <ProposalCard
          key={proposal.id}
          proposal={proposal}
          decide={decide}
          refresh={() => void queryClient.invalidateQueries({ queryKey: key })}
        />
      ))}
    </Stack>
  )
}
