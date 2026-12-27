import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as DocumentPicker from 'expo-document-picker'
import {
  ApiError,
  maxArtifactBytes,
  maxArtifactPageSize,
} from '@promethee/api-client'
import { deadline, uploadTimeoutMs } from '../api'
import { paged, reads } from '../cache'
import { useExclusive } from '../exclusive'
import { foreground } from '../focus'
import type { Learner } from '../learning/queries'

/**
 * Queries of the library, with the keys of the site
 * (`apps/web/src/features/library`): the STL files of the whole workshop,
 * page by page, and the learner's own, offered as a lesson realization.
 */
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

/** Library files are shared by the workshop: read again when shown. */
export function useArtifacts({ client, userId }: Learner, page: number) {
  return useQuery({
    queryKey: [...artifactsKey(userId), page],
    ...reads('library.read'),
    queryFn: ({ signal }) =>
      client.listArtifacts(page, signal, { size: libraryPageSize }),
    ...paged,
    ...foreground,
  })
}

/** The learner's latest STL files, offered as a lesson realization. */
export function useMyArtifacts({ client, userId }: Learner) {
  return useQuery({
    queryKey: [...artifactsKey(userId), 'mine'],
    ...reads('library.read'),
    queryFn: ({ signal }) =>
      client.listArtifacts(1, signal, {
        size: maxArtifactPageSize,
        mine: true,
      }),
    staleTime: 60_000,
  })
}

/**
 * Uploads a file chosen on the phone. A file over 5 Mio is refused before
 * it is read. The upload waits up to `uploadTimeoutMs`, longer than a
 * read. Then, as on the site, every list of files is read again: the
 * one shown at once, the others when shown, the lesson's included.
 */
export function useUploadArtifact({ client, userId }: Learner) {
  const queryClient = useQueryClient()
  return useExclusive(
    useMutation({
      mutationFn: async (file: PickedFile) => {
        if (file.size !== null && file.size > maxArtifactBytes)
          throw new ApiError('ARTIFACT_TOO_LARGE')
        const content = await readFile(file)
        const signal = deadline(uploadTimeoutMs)
        try {
          return await client.uploadArtifact(file.name, content, { signal })
        } catch (error) {
          // Past its deadline, the upload failed as a lost network.
          if (signal.aborted) throw new ApiError('NETWORK_ERROR')
          throw error
        }
      },
      // Not awaited: a list on its first read keeps that read, which the
      // upload would otherwise wait for.
      onSuccess: () =>
        void queryClient.invalidateQueries({ queryKey: artifactsKey(userId) }),
    }),
  )
}
