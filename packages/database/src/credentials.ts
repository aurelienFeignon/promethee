import type { PrismaClient } from '../generated/prisma/client.js'

/** What leaves the keyring: the metadata, never the sealed key. */
const metadata = {
  id: true,
  provider: true,
  label: true,
  createdAt: true,
  verifiedAt: true,
} as const

/** A key sealed by the API (AES-256-GCM): the repository never sees it. */
export interface SealedKey {
  ciphertext: Uint8Array<ArrayBuffer>
  iv: Uint8Array<ArrayBuffer>
  tag: Uint8Array<ArrayBuffer>
}

/**
 * Provider keys of the adults (ADR 0006). Every call but `findForUse`
 * names the owner: an adult reaches only its own keys.
 */
export function createCredentialsRepository(client: PrismaClient) {
  return {
    list: (ownerId: string) =>
      client.providerCredential.findMany({
        where: { ownerId },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: metadata,
      }),
    count: (ownerId: string) =>
      client.providerCredential.count({ where: { ownerId } }),
    create: (
      data: {
        id: string
        ownerId: string
        provider: 'ANTHROPIC'
        label: string
        createdAt: Date
      } & SealedKey,
    ) =>
      client.providerCredential.create({
        data: { ...data, verifiedAt: data.createdAt },
        select: metadata,
      }),
    /** The key of the credential and its label replaced; null when not the owner's. */
    async replace(
      id: string,
      ownerId: string,
      data: { label: string; verifiedAt: Date } & SealedKey,
    ) {
      const result = await client.providerCredential.updateMany({
        where: { id, ownerId },
        data,
      })
      return result.count
        ? client.providerCredential.findUnique({
            where: { id },
            select: metadata,
          })
        : null
    },
    /** The provider of the owner's credential, to seal its new key. */
    findOwned: (id: string, ownerId: string) =>
      client.providerCredential.findFirst({
        where: { id, ownerId },
        select: metadata,
      }),
    async remove(id: string, ownerId: string) {
      const result = await client.providerCredential.deleteMany({
        where: { id, ownerId },
      })
      return result.count > 0
    },
    /**
     * A credential with the sealed key and the state of its owner, for the
     * assistant (T5) to check it still serves a child.
     */
    findForUse: (id: string) =>
      client.providerCredential.findUnique({
        where: { id },
        select: {
          ...metadata,
          ownerId: true,
          ciphertext: true,
          iv: true,
          tag: true,
          owner: { select: { role: true, status: true } },
        },
      }),
  }
}

export type CredentialsRepository = ReturnType<
  typeof createCredentialsRepository
>
