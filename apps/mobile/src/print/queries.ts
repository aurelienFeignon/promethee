import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  childrenKey,
  printLaunchesKey,
  printSlipKey,
} from '@promethee/api-client'
import { reads } from '../cache'
import { useExclusive, useSecretOnce } from '../exclusive'
import type { Learner } from '../learning/queries'

/**
 * Queries of the print slip, with the keys of the site
 * (`apps/web/src/features/print`). Nothing is kept on the phone: the
 * slip is read again on each opening, as the site does, and the API
 * decides whether a child sees it (its lessons and their quiz first).
 */

/**
 * The slip of a library file: the verdict of the two checks and the
 * file. Never retried, as on the site: a `LESSON_REQUIRED` stays one, and
 * each read counts against the limit of 30 a minute.
 */
export function usePrintSlip({ client, userId }: Learner, artifactId: string) {
  return useQuery({
    queryKey: printSlipKey(userId, artifactId),
    ...reads('library.read'),
    queryFn: ({ signal }) => client.getPrintSlip(artifactId, signal),
    retry: false,
  })
}

/** The children of an adult, to say for which one it started the print. */
export function useChildren({ client, userId }: Learner, enabled: boolean) {
  return useQuery({
    queryKey: childrenKey(userId),
    queryFn: ({ signal }) => client.listChildren(signal),
    enabled,
  })
}

/** For whom the start is noted: a child of the adult, or the child itself. */
export type LaunchFor = { childId: string } | { parentCode: string }

/**
 * The adult notes it started the print on the printer's screen: on its
 * own account for one of its children, on the child's with its parent
 * code. Prométhée sends nothing to the printer. The parent code is no
 * variable of the mutation (`useSecretOnce`), as in the tranches M3 and
 * M4: it never enters the cache.
 */
export function usePrintLaunch(
  { client, userId }: Learner,
  artifactId: string,
) {
  const queryClient = useQueryClient()
  const parentCode = useSecretOnce()
  const launch = useExclusive(
    useMutation({
      mutationFn: (childId: string | null) =>
        client.recordPrintLaunch(
          artifactId,
          childId
            ? { launched: true, childId }
            : { launched: true, parentCode: parentCode.take() },
        ),
      onSuccess: (_entry, childId) =>
        queryClient.invalidateQueries({
          queryKey: printLaunchesKey(userId, childId ?? userId),
        }),
    }),
  )
  /** Notes the start, with the code typed on the child's account. */
  const record = (
    target: LaunchFor,
    onSuccess: (
      entry: Awaited<ReturnType<typeof client.recordPrintLaunch>>,
    ) => void,
  ) =>
    'childId' in target
      ? launch.run(target.childId, { onSuccess })
      : launch.run(null, parentCode.put(target.parentCode, { onSuccess }))
  return { ...launch, record }
}
