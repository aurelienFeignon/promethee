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

/** No row matched an update: the credential is not, or no longer, there. */
const isMissing = (error: unknown) =>
  error instanceof Error && 'code' in error && error.code === 'P2025'

/**
 * Provider keys of the adults (ADR 0006). Every call but `findForChild`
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
    /**
     * Stores a key while its owner holds fewer than `limit`, counted in
     * the same transaction; null once the limit is reached.
     */
    create: (
      data: {
        id: string
        ownerId: string
        provider: 'ANTHROPIC'
        label: string
        createdAt: Date
      } & SealedKey,
      limit: number,
    ) =>
      client.$transaction(async (transaction) => {
        const held = await transaction.providerCredential.count({
          where: { ownerId: data.ownerId },
        })
        if (held >= limit) return null
        return transaction.providerCredential.create({
          data: { ...data, verifiedAt: data.createdAt },
          select: metadata,
        })
      }),
    /** The key and the label replaced; null when not the owner's. */
    async replace(
      id: string,
      ownerId: string,
      data: { label: string; verifiedAt: Date } & SealedKey,
    ) {
      try {
        return await client.providerCredential.update({
          where: { id, ownerId },
          data,
          select: metadata,
        })
      } catch (error) {
        if (isMissing(error)) return null
        throw error
      }
    },
    /** The provider of the owner's credential, to seal its new key. */
    findOwned: (id: string, ownerId: string) =>
      client.providerCredential.findFirst({
        where: { id, ownerId },
        select: { provider: true },
      }),
    /**
     * The sealed key of the owner's credential, for one turn of the
     * assistant (T3): the API opens it in memory for that turn only.
     */
    findSealed: (id: string, ownerId: string) =>
      client.providerCredential.findFirst({
        where: { id, ownerId },
        select: { provider: true, ciphertext: true, iv: true, tag: true },
      }),
    async remove(id: string, ownerId: string) {
      const result = await client.providerCredential.deleteMany({
        where: { id, ownerId },
      })
      return result.count > 0
    },
    /**
     * The owner of a credential and the author of the child's `ai.chat`
     * grant still in force, for the assistant (T5) to check the key serves
     * the child. Never the sealed key.
     */
    async findForChild(id: string, childId: string) {
      const [credential, grant] = await Promise.all([
        client.providerCredential.findUnique({
          where: { id },
          select: {
            ownerId: true,
            owner: { select: { role: true, status: true } },
          },
        }),
        client.privilegeGrant.findUnique({
          where: { childId_code: { childId, code: 'ai.chat' } },
          select: { grantedById: true, revokedAt: true },
        }),
      ])
      return credential && grant && !grant.revokedAt
        ? { ...credential, grantedById: grant.grantedById }
        : null
    },
  }
}

export type CredentialsRepository = ReturnType<
  typeof createCredentialsRepository
>
