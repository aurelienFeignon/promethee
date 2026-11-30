import { useId, useState } from 'react'
import {
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import type { PracticalStage } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'

function ConfirmReview({
  stage,
  confirm,
}: {
  stage: PracticalStage
  confirm: () => Promise<unknown>
}) {
  const { t } = useTranslation('skills')
  const [observed, setObserved] = useState(false)
  const save = useMutation({ mutationFn: confirm })
  return (
    <Stack
      component="form"
      spacing={2}
      onSubmit={(event) => {
        event.preventDefault()
        if (observed && !save.isPending) save.mutate()
      }}
    >
      <FormControlLabel
        control={
          <Checkbox
            checked={observed}
            onChange={(_event, checked) => setObserved(checked)}
          />
        }
        disabled={save.isPending}
        label={t(
          stage === 'MASTERY' ? 'masteryAttestation' : 'reviewAttestation',
        )}
      />
      <QueryState
        loading={false}
        loadingText=""
        error={save.error}
        fetching={save.isPending}
        retry={() => {
          if (observed) save.mutate()
        }}
      />
      <Button
        type="submit"
        variant="contained"
        disabled={!observed || save.isPending}
        sx={{ alignSelf: 'flex-start', minHeight: designTokens.touchSize }}
      >
        {t(
          save.isPending
            ? 'approving'
            : stage === 'MASTERY'
              ? 'approveMastery'
              : 'approve',
        )}
      </Button>
    </Stack>
  )
}

export function PracticalReviewPanel({ userId }: { userId: string }) {
  const { t, i18n } = useTranslation('skills')
  const heading = useId()
  const locale = resolveLocale(i18n.resolvedLanguage)
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const client = createApiClient({ getLanguage: () => locale })
  const queryClient = useQueryClient()
  const key = ['practical-candidates', userId]
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => client.getPracticalCandidates(signal),
    retry: false,
  })

  return (
    <SurfacePanel labelId={heading}>
      <Stack spacing={4}>
        <Typography id={heading} component="h2" variant="h5">
          {t('reviewHeading')}
        </Typography>
        <QueryState
          loading={query.isPending}
          loadingText={t('reviewLoading')}
          error={query.error}
          fetching={query.isFetching}
          retry={() => void query.refetch()}
        />
        {query.data?.length === 0 && (
          <Typography>{t('reviewEmpty')}</Typography>
        )}
        {query.data?.map(({ id, displayName, reviewedAt, masteredAt }) => (
          <Stack key={id} spacing={2}>
            <Typography component="h3" variant="h6">
              {displayName}
            </Typography>
            {reviewedAt && (
              <Typography
                component="time"
                dateTime={reviewedAt}
                color="text.secondary"
              >
                {t('reviewedOn', { date: date.format(new Date(reviewedAt)) })}
              </Typography>
            )}
            {masteredAt ? (
              <Typography
                component="time"
                dateTime={masteredAt}
                color="text.secondary"
              >
                {t('masteredOn', { date: date.format(new Date(masteredAt)) })}
              </Typography>
            ) : (
              <ConfirmReview
                key={reviewedAt ?? 'autonomy'}
                stage={reviewedAt ? 'MASTERY' : 'AUTONOMY'}
                confirm={async () => {
                  const review = await client.confirmPracticalReview(
                    id,
                    true,
                    reviewedAt ? 'MASTERY' : 'AUTONOMY',
                  )
                  await queryClient.cancelQueries({ queryKey: key })
                  queryClient.setQueryData<typeof query.data>(key, (current) =>
                    current?.map((candidate) =>
                      candidate.id === id
                        ? { ...candidate, ...review }
                        : candidate,
                    ),
                  )
                }}
              />
            )}
          </Stack>
        ))}
      </Stack>
    </SurfacePanel>
  )
}
