import type { ArtifactsRepository } from '@promethee/database'

export type ArtifactMetadata = NonNullable<
  Awaited<ReturnType<ArtifactsRepository['get']>>
>

export function serializeArtifact({
  createdAt,
  uploadedBy,
  ...artifact
}: ArtifactMetadata) {
  return {
    ...artifact,
    createdAt: createdAt.toISOString(),
    uploadedBy: uploadedBy.displayName,
  }
}
