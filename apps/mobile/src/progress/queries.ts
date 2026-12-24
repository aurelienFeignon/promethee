import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PracticalStage } from '@promethee/api-client'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { useLanguage } from '../learning/queries'
import type { Learner } from '../learning/queries'

/**
 * Queries of « Progrès », with the keys of the site
 * (`apps/web/src/features/curriculum`): skills, learning history and the
 * practical reviews of the administrator. The badges and points are read by
 * `useRewards` of the lessons. A completion, an answer or a realization
 * marks them stale (`learning/queries.ts`).
 */
type Candidates = Awaited<ReturnType<MobileClient['getPracticalCandidates']>>

export function useSkills({ client, userId }: Learner) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['skills', userId, language],
    queryFn: ({ signal }) => client.getSkills(signal),
  })
}

export function useLearningHistory({ client, userId }: Learner, page: number) {
  const language = useLanguage()
  return useQuery({
    queryKey: ['learning-history', userId, page, language],
    queryFn: ({ signal }) => client.getLearningHistory(page, signal),
  })
}

const candidatesKey = (userId: string) => ['practical-candidates', userId]

/** Learners whose FreeCAD sketch the administrator may confirm. */
export function usePracticalCandidates({ client, userId }: Learner) {
  return useQuery({
    queryKey: candidatesKey(userId),
    queryFn: ({ signal }) => client.getPracticalCandidates(signal),
  })
}

/**
 * Confirms the autonomy, then the mastery, of a learner. The dates sent
 * back take their place in the list, as on the site.
 */
export function useConfirmReview({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: ({ id, stage }: { id: string; stage: PracticalStage }) =>
        client.confirmPracticalReview(id, true, stage),
      async onSuccess(review, { id }) {
        const queryKey = candidatesKey(userId)
        await queryClient.cancelQueries({ queryKey })
        queryClient.setQueryData<Candidates>(queryKey, (current) =>
          current?.map((candidate) =>
            candidate.id === id ? { ...candidate, ...review } : candidate,
          ),
        )
      },
    }),
  )
}
