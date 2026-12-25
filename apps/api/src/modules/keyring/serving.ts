import type { CredentialsRepository } from '@promethee/database'
import type { Actor } from '../access/access.js'

/**
 * Whether the credential named in the `config` of a child's `ai.chat` may
 * serve it (ADR 0006): it exists, and its owner is an approved adult among
 * the child's ACTIVE guardians. Read at each use, without cache: deleting
 * the key, the adult's account or the link cuts the assistant at the next
 * request. The `ai.*` codes stay closed until T5 whatever it answers.
 */
export async function credentialServesChild(
  credentials: Pick<CredentialsRepository, 'findForUse'>,
  child: Actor,
  credentialId: string,
) {
  if (child.role !== 'CHILD' || child.status !== 'ACTIVE') return false
  const credential = await credentials.findForUse(credentialId)
  return Boolean(
    credential &&
    credential.owner.role === 'PARENT' &&
    credential.owner.status === 'ACTIVE' &&
    child.guardianIds.includes(credential.ownerId),
  )
}
