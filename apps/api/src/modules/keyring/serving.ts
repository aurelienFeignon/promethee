import type { CredentialsRepository } from '@promethee/database'
import type { Actor } from '../access/access.js'

/**
 * Whether the credential named in the `config` of a child's `ai.chat` may
 * serve it (ADR 0006): it exists, it belongs to the adult who granted that
 * `ai.chat`, still in force, and this adult is approved and among the
 * child's ACTIVE guardians. The key of another guardian never serves. Read
 * at each use, without cache: deleting the key, the adult's account, the
 * link or the grant cuts the assistant at the next request. The `ai.*`
 * codes stay closed until T5 whatever it answers.
 */
export async function credentialServesChild(
  credentials: Pick<CredentialsRepository, 'findForChild'>,
  child: Actor,
  credentialId: string,
) {
  if (child.role !== 'CHILD' || child.status !== 'ACTIVE') return false
  const found = await credentials.findForChild(credentialId, child.id)
  return Boolean(
    found &&
    found.grantedById === found.ownerId &&
    found.owner.role === 'PARENT' &&
    found.owner.status === 'ACTIVE' &&
    child.guardianIds.includes(found.ownerId),
  )
}
