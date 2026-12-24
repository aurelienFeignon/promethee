import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { ConflictError, errorCode } from '@promethee/api-client'
import type { BillOfMaterials, ProjectMaterial } from '@promethee/api-client'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { shared } from '../focus'
import {
  inventoryKey,
  inventoryPickerKey,
  keepItem,
} from '../inventory/queries'
import type { Learner } from '../learning/queries'

type LineInput = Parameters<MobileClient['addProjectMaterial']>[1]
type LineUpdate = Parameters<MobileClient['updateProjectMaterial']>[2]
type Consumption = Parameters<MobileClient['consumeProjectMaterials']>[1]

/** The bill of materials of a project, with the key of the site. */
export const materialsKey = (userId: string, projectId: string) => [
  'project-materials',
  userId,
  projectId,
]

/**
 * The bill of materials of a project and its writes, as `useBillCache` of
 * the site. A line written replaces or joins the cached bill, a use stores
 * the bill returned; only a stale or missing line (409, 404) or a refused
 * use reads the bill again. A use, or an item gone, changes the stocks:
 * the inventory is read again.
 */
export function useProjectMaterials(
  { client, userId }: Learner,
  projectId: string,
) {
  const queryClient = useQueryClient()
  const queryKey = materialsKey(userId, projectId)
  const bill = useQuery({
    queryKey,
    queryFn: ({ signal }) => client.listProjectMaterials(projectId, signal),
    ...shared,
  })
  const change = async (
    edit: (entries: ProjectMaterial[]) => ProjectMaterial[],
  ) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData<BillOfMaterials>(
      queryKey,
      (current) => current && { entries: edit(current.entries) },
    )
  }
  /** The line written, in place of its previous state or at the end. */
  const put = (line: ProjectMaterial) =>
    change((entries) =>
      entries.some(({ id }) => id === line.id)
        ? entries.map((entry) => (entry.id === line.id ? line : entry))
        : [...entries, line],
    )
  const staleInventory = () =>
    Promise.all(
      [inventoryKey(userId), inventoryPickerKey(userId)].map((key) =>
        queryClient.invalidateQueries({ queryKey: key }),
      ),
    )
  /**
   * After a line write: read the bill again if it was stale. The newer
   * line of a 409 shows at once, while the bill is read.
   */
  const settle = async (_data: unknown, error: Error | null) => {
    const missing = errorCode(error) === 'NOT_FOUND'
    // The client checked it against the conflict schema of the route.
    if (error instanceof ConflictError)
      await put(error.current as ProjectMaterial)
    if (missing || error instanceof ConflictError)
      void queryClient.invalidateQueries({ queryKey })
    // The item may have left the inventory: the selector reads it again.
    if (missing) void staleInventory()
  }
  /** The whole bill returned by a use, with the stocks of its items. */
  const store = async (current: BillOfMaterials) => {
    await queryClient.cancelQueries({ queryKey })
    queryClient.setQueryData(queryKey, current)
    for (const { item } of current.entries) keepItem(queryClient, userId, item)
  }

  const add = useExclusive(
    useMutation({
      mutationFn: (payload: LineInput) =>
        client.addProjectMaterial(projectId, payload),
      onSuccess: put,
      onSettled: settle,
    }),
  )
  const update = useExclusive(
    useMutation({
      mutationFn: ({
        line,
        ...payload
      }: { line: ProjectMaterial } & Omit<LineUpdate, 'version'>) =>
        client.updateProjectMaterial(projectId, line.id, {
          ...payload,
          version: line.version,
        }),
      onSuccess: put,
      onSettled: settle,
    }),
  )
  const remove = useExclusive(
    useMutation({
      mutationFn: (line: ProjectMaterial) =>
        client.removeProjectMaterial(projectId, line.id, line.version),
      onSuccess: (_result, line) =>
        change((entries) => entries.filter(({ id }) => id !== line.id)),
      onSettled: settle,
    }),
  )
  const consume = useExclusive(
    useMutation({
      mutationFn: (payload: Consumption) =>
        client.consumeProjectMaterials(projectId, payload),
      onSuccess: store,
      async onError(error) {
        if (error instanceof ConflictError)
          return store(error.current as BillOfMaterials)
        if (errorCode(error) === 'INSUFFICIENT_STOCK')
          await queryClient.invalidateQueries({ queryKey })
      },
      // A use changes the stocks; a refusal tells they changed.
      onSettled: staleInventory,
    }),
  )
  return { bill, add, update, remove, consume }
}

export type ProjectMaterialsState = ReturnType<typeof useProjectMaterials>

/**
 * Items of the inventory offered for the bill, searched by name, as the
 * selector of the site. Read once the field is first used.
 */
export function useItemChoices(
  { client, userId }: Learner,
  search: string,
  enabled: boolean,
) {
  return useQuery({
    // Out of the inventory key: the writes of the inventory leave it be.
    queryKey: [...inventoryPickerKey(userId), search],
    queryFn: ({ signal }) => client.listInventory(1, { search }, signal),
    enabled,
    placeholderData: keepPreviousData,
    ...shared,
  })
}
