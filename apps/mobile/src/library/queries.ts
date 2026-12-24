import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Query } from '@tanstack/react-query'
import * as DocumentPicker from 'expo-document-picker'
import {
  ApiError,
  maxArtifactBytes,
  maxArtifactPageSize,
} from '@promethee/api-client'
import type { MobileClient } from '../api'
import { useExclusive } from '../exclusive'
import { shared } from '../focus'
import type { Learner } from '../learning/queries'

/**
 * Queries of the library, with the keys of the site
 * (`apps/web/src/features/library`): the STL files of the whole workshop,
 * page by page, and the learner's own, offered as a lesson realization.
 */
type Artifacts = Awaited<ReturnType<MobileClient['listArtifacts']>>
type Artifact = Artifacts['entries'][number]

export const artifactsKey = (userId: string) => ['artifacts', userId]

/** Files of a library page, as the site's: the API's default size. */
export const libraryPageSize = 20

/** File chosen on the phone, before it is read. */
export interface PickedFile {
  name: string
  /** Bytes, when the system tells them. */
  size: number | null
  uri: string
}

/**
 * Opens the system picker. Android names STL files by many MIME types, or
 * none: any file may be chosen, and its name and size are checked as the
 * site's client does, before anything is sent.
 */
export async function pickFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  })
  const asset = result.canceled ? undefined : result.assets[0]
  return asset
    ? { name: asset.name, size: asset.size ?? null, uri: asset.uri }
    : null
}

/** Reads the copy of the chosen file; React Native fetches local files. */
async function readFile({ uri }: PickedFile) {
  try {
    return await (await globalThis.fetch(uri)).blob()
  } catch {
    throw new ApiError('INVALID_ARTIFACT')
  }
}

/**
 * Puts a file just uploaded at the top of a cached list, newest first as
 * the API sorts, and keeps the page at its size.
 */
export function prependArtifact(
  list: Artifacts,
  artifact: Artifact,
  size: number,
): Artifacts {
  const entries = [
    artifact,
    ...list.entries.filter(({ id }) => id !== artifact.id),
  ]
  return {
    entries: entries.slice(0, size),
    hasMore: list.hasMore || entries.length > size,
  }
}

const hasData = (query: Query) => query.state.data !== undefined

/** Library files are shared by the workshop: read again when shown. */
export function useArtifacts({ client, userId }: Learner, page: number) {
  return useQuery({
    queryKey: [...artifactsKey(userId), page],
    queryFn: ({ signal }) =>
      client.listArtifacts(page, signal, { size: libraryPageSize }),
    ...shared,
  })
}

/**
 * Uploads a file chosen on the phone. A file over 5 Mio is refused before
 * it is read. The file sent back joins the first page of the library and
 * the learner's own files, so that a lesson may attach it at once; the
 * other pages are read again when shown.
 */
export function useUploadArtifact({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: async (file: PickedFile) => {
        if (file.size !== null && file.size > maxArtifactBytes)
          throw new ApiError('ARTIFACT_TOO_LARGE')
        return client.uploadArtifact(file.name, await readFile(file))
      },
      async onSuccess(artifact) {
        const prefix = artifactsKey(userId)
        // A list still on its first read is not cancelled: it would stay
        // without data. Only the lists already shown take the file.
        const shown = { queryKey: prefix, predicate: hasData }
        await queryClient.cancelQueries(shown)
        const lists = [
          [1, libraryPageSize],
          ['mine', maxArtifactPageSize],
        ] as const
        for (const [page, size] of lists)
          queryClient.setQueryData<Artifacts>([...prefix, page], (list) =>
            list ? prependArtifact(list, artifact, size) : list,
          )
        void queryClient.invalidateQueries({
          queryKey: prefix,
          refetchType: 'none',
        })
        // A first read sent before the upload may miss the file: it starts
        // again.
        void queryClient.refetchQueries({
          queryKey: prefix,
          type: 'active',
          predicate: (query) => !hasData(query),
        })
      },
    }),
  )
}
