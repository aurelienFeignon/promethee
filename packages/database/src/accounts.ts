import { randomBytes } from 'node:crypto'
import {
  assistantRequirements,
  childAssistantCodes,
  childReadCodes,
  privilegeRequirements,
  gatedAssistantKeys,
  gatedAssistantTools,
} from '@promethee/contracts'
import type {
  GatedAssistantTool,
  PrivilegeCode,
  PrivilegeMode,
  WorkshopPrivilegeCode,
} from '@promethee/contracts'
import type { Prisma, PrismaClient } from '../generated/prisma/client.js'
import { birthColumns, profile } from './auth.js'
import type { BirthMonth } from './auth.js'

type Transaction = Prisma.TransactionClient

const day = 24 * 60 * 60 * 1000
/** An account still pending after this long is purged with its data. */
export const pendingRetentionMs = 30 * day
/** The journal keeps a year of events. */
export const journalRetentionMs = 365 * day
/** Least delay between two USED_DENIED events of one child and code. */
const deniedEveryMs = 60 * 60 * 1000

/** A unique constraint refused the write (email or identifier taken). */
function isUniqueViolation(error: unknown) {
  return error instanceof Error && 'code' in error && error.code === 'P2002'
}

const childFields = {
  id: true,
  displayName: true,
  username: true,
  birthYear: true,
  birthMonth: true,
  guardians: {
    where: { status: 'ACTIVE' },
    select: { guardian: { select: { id: true, displayName: true } } },
    orderBy: { activatedAt: 'asc' },
  },
  privileges: {
    select: {
      code: true,
      mode: true,
      grantedAt: true,
      revokedAt: true,
      revokedById: true,
      grantedById: true,
      config: true,
      noticeVersion: true,
      consentAt: true,
      childAssentAt: true,
      grantedBy: { select: { displayName: true } },
      revokedBy: { select: { displayName: true } },
    },
    orderBy: { code: 'asc' },
  },
} as const satisfies Prisma.UserSelect

/** A print started, as the journal « who started » shows it (T8). */
const printLaunchFields = {
  id: true,
  filename: true,
  createdAt: true,
  adult: { select: { displayName: true } },
} as const satisfies Prisma.PrintLaunchSelect

/**
 * Codes that need `code`, directly or not: revoked along with it. The
 * assistant's reads need `ai.chat` and their workshop code (ADR 0006).
 */
function dependents(code: string): string[] {
  const direct = [
    ...Object.entries(privilegeRequirements),
    ...Object.entries(assistantRequirements),
  ]
    .filter(([, needed]) => needed.some((value) => value === code))
    .map(([dependent]) => dependent)
  return direct.flatMap((dependent) => [dependent, ...dependents(dependent)])
}

/** A grant row revoked by a guardian other than `actorId`, still linked. */
const blockedFor = (
  row: { revokedAt: Date | null; revokedById: string | null } | undefined,
  actorId: string,
  guardians: readonly string[],
) =>
  Boolean(
    row?.revokedAt &&
    row.revokedById &&
    row.revokedById !== actorId &&
    guardians.includes(row.revokedById),
  )

/** Active ACTIVE guardians of a child. */
async function guardianIds(transaction: Transaction, childId: string) {
  const links = await transaction.guardianLink.findMany({
    where: { childId, status: 'ACTIVE' },
    select: { guardianId: true },
  })
  return links.flatMap(({ guardianId }) => (guardianId ? [guardianId] : []))
}

/**
 * Columns of a new account by role. An adult signs in by its email: its
 * identifier is random. A child has no email.
 */
function accountColumns(
  account:
    | { role: 'PARENT'; email: string }
    | { role: 'CHILD'; username: string; birth: BirthMonth | null },
) {
  return account.role === 'PARENT'
    ? {
        role: 'PARENT' as const,
        email: account.email,
        username: `u-${randomBytes(15).toString('hex')}`,
      }
    : {
        role: 'CHILD' as const,
        username: account.username,
        ...birthColumns(account.birth),
      }
}

/** Grants `code` in AUTONOMOUS mode to a child, with its journal entry. */
async function writeGrant(
  transaction: Transaction,
  childId: string,
  code: string,
  actorId: string | null,
  now: Date,
) {
  const grant = { childId, code, mode: 'AUTONOMOUS' as const }
  await transaction.privilegeGrant.create({
    data: { ...grant, grantedById: actorId, grantedAt: now },
  })
  await transaction.privilegeEvent.create({
    data: { ...grant, type: 'GRANTED', actorId, createdAt: now },
  })
}

/**
 * Grants `code` to a child, or changes its grant: `held` keeps the date of
 * the grant in force, otherwise the grant starts again at `now`.
 */
async function grantCode(
  transaction: Transaction,
  childId: string,
  code: string,
  data: Omit<
    Prisma.PrivilegeGrantUncheckedCreateInput,
    'childId' | 'code' | 'grantedAt'
  >,
  held: boolean,
  now: Date,
) {
  await transaction.privilegeGrant.upsert({
    where: { childId_code: { childId, code } },
    create: { childId, code, ...data, grantedAt: now },
    update: held
      ? data
      : { ...data, grantedAt: now, revokedAt: null, revokedById: null },
  })
}

/**
 * The plans of a child waiting for a decision stop with its right to
 * propose them (ADR 0006, T6): cancelled in the transaction of the
 * revocation, they never come back with a new grant.
 */
const cancelPlans = (transaction: Transaction, childId: string, now: Date) =>
  transaction.agentProposal.updateMany({
    where: { authorId: childId, status: 'PENDING' },
    data: { status: 'CANCELLED', decidedAt: now },
  })

export type LinkChildResult =
  'linked' | 'missing-child' | 'missing-guardian' | 'already-linked' | 'limit'

export type PrivilegeChangeResult =
  | { result: 'saved' }
  | { result: 'blocked'; code: string }
  | { result: 'requirement'; code: string }

export type AssistantGrantResult =
  | { result: 'saved' }
  | { result: 'blocked'; code: string }
  | { result: 'credential' | 'birth' | 'autonomy' }
  /** A tool of tier 5 asked without its workshop code: refused, not trimmed. */
  | { result: 'tier-five'; tool: GatedAssistantTool }

export type ClaimResult =
  | { result: 'claimed' | 'joined'; childId: string }
  | { result: 'invalid' }
  | { result: 'limit' }

export function createAccountsRepository(client: PrismaClient) {
  // Last USED_DENIED journaled, by child and code: a screen retrying a
  // refused read reaches the database once an hour at most.
  const lastDenied = new Map<string, number>()
  return {
    /**
     * Public sign-up: an adult waits for the operator, a child for an adult
     * who claims it. Null when the email or the identifier is taken.
     */
    async signUp(
      account:
        | { role: 'PARENT'; email: string }
        | { role: 'CHILD'; username: string; birth: BirthMonth },
      fields: { displayName: string; passwordHash: string },
      now: Date,
    ) {
      try {
        return await client.user.create({
          data: {
            ...fields,
            ...accountColumns(account),
            status:
              account.role === 'PARENT' ? 'PENDING_APPROVAL' : 'PENDING_CLAIM',
            createdAt: now,
          },
          select: profile,
        })
      } catch (error) {
        if (isUniqueViolation(error)) return null
        throw error
      }
    },
    /** The operator of the instance, if one exists. */
    findOperator: () =>
      client.user.findFirst({
        where: { isOperator: true, status: 'ACTIVE' },
        select: { id: true, householdId: true },
      }),
    /** Household of an approved adult, by email (CLI). */
    findAdult: (email: string) =>
      client.user.findFirst({
        where: { email, role: 'PARENT', status: 'ACTIVE' },
        select: { id: true, householdId: true },
      }),
    listPendingAdults: () =>
      client.user.findMany({
        where: { role: 'PARENT', status: 'PENDING_APPROVAL' },
        select: { id: true, displayName: true, email: true, createdAt: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    async approveAdult(id: string, householdId: string) {
      const result = await client.user.updateMany({
        where: { id, role: 'PARENT', status: 'PENDING_APPROVAL' },
        data: { status: 'ACTIVE', householdId },
      })
      return result.count === 1
    },
    /** Deletes an adult never approved, who holds no data yet. */
    async refuseAdult(id: string) {
      const result = await client.user.deleteMany({
        where: { id, role: 'PARENT', status: 'PENDING_APPROVAL' },
      })
      return result.count === 1
    },
    /**
     * Opens the invitation code of a child waiting to be claimed. A new code
     * ends the previous one. False when the child is no longer waiting.
     */
    openChildInvitation: (childId: string, hash: string, expiresAt: Date) =>
      client.$transaction(async (transaction) => {
        const waiting = await transaction.user.count({
          where: { id: childId, role: 'CHILD', status: 'PENDING_CLAIM' },
        })
        if (!waiting) return false
        await transaction.guardianLink.deleteMany({
          where: { childId, status: 'PENDING', invitedById: null },
        })
        await transaction.guardianLink.create({
          data: {
            childId,
            status: 'PENDING',
            inviteHash: hash,
            inviteExpiresAt: expiresAt,
          },
        })
        return true
      }),
    /**
     * Invitation of the second holder of parental authority by a guardian.
     * A new code of the same guardian ends the previous one. False when the
     * child already has two guardians.
     */
    openGuardianInvitation: (
      childId: string,
      inviterId: string,
      hash: string,
      expiresAt: Date,
    ) =>
      client.$transaction(async (transaction) => {
        if ((await guardianIds(transaction, childId)).length >= 2) return false
        await transaction.guardianLink.deleteMany({
          where: { childId, status: 'PENDING', invitedById: inviterId },
        })
        await transaction.guardianLink.create({
          data: {
            childId,
            invitedById: inviterId,
            status: 'PENDING',
            inviteHash: hash,
            inviteExpiresAt: expiresAt,
          },
        })
        return true
      }),
    /**
     * Claims an invitation for the approved adult `adultId`: the child's own
     * code links a waiting child, a guardian's code adds the second
     * guardian. A wrong code names no invitation, so it ends none: the
     * attempt limits by adult and by address bound the guessing (ADR 0003).
     */
    claim: (adultId: string, hash: string, now: Date) =>
      client.$transaction(async (transaction): Promise<ClaimResult> => {
        const link = await transaction.guardianLink.findFirst({
          where: {
            inviteHash: hash,
            status: 'PENDING',
            inviteExpiresAt: { gt: now },
          },
          select: {
            id: true,
            childId: true,
            invitedById: true,
            child: { select: { status: true } },
          },
        })
        if (!link) return { result: 'invalid' }
        const guardians = await guardianIds(transaction, link.childId)
        const claiming = link.child.status === 'PENDING_CLAIM'
        if (
          guardians.includes(adultId) ||
          (!claiming && link.invitedById === null)
        )
          return { result: 'invalid' }
        if (guardians.length >= 2) return { result: 'limit' }
        const adult = await transaction.user.findUniqueOrThrow({
          where: { id: adultId },
          select: { householdId: true },
        })
        // Single use: the code is gone once claimed.
        await transaction.guardianLink.delete({ where: { id: link.id } })
        await transaction.guardianLink.create({
          data: {
            childId: link.childId,
            guardianId: adultId,
            invitedById: link.invitedById,
            status: 'ACTIVE',
            activatedAt: now,
          },
        })
        if (claiming)
          await transaction.user.update({
            where: { id: link.childId },
            data: { status: 'ACTIVE', householdId: adult.householdId },
          })
        return {
          result: claiming ? 'claimed' : 'joined',
          childId: link.childId,
        }
      }),
    /** Children of a guardian, or every claimed child for `null`. */
    listChildren: (guardianId: string | null) =>
      client.user.findMany({
        where: {
          role: 'CHILD',
          status: 'ACTIVE',
          ...(guardianId && {
            guardians: { some: { guardianId, status: 'ACTIVE' } },
          }),
        },
        select: childFields,
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      }),
    /** Ids of the claimed children of a guardian. */
    listChildIds: async (guardianId: string) =>
      (
        await client.guardianLink.findMany({
          where: {
            guardianId,
            status: 'ACTIVE',
            child: { role: 'CHILD', status: 'ACTIVE' },
          },
          select: { childId: true },
        })
      ).map(({ childId }) => childId),
    getChild: (childId: string) =>
      client.user.findFirst({
        where: { id: childId, role: 'CHILD', status: 'ACTIVE' },
        select: childFields,
      }),
    /**
     * Applies the revocations, then the grants, of one save. Nothing is
     * written when a grant is blocked by the other guardian's revocation
     * or misses a requirement. Revoking a code revokes the codes that need
     * it. Every change is journaled.
     */
    changePrivileges: (
      childId: string,
      actorId: string,
      changes: {
        grant: { code: PrivilegeCode; mode: PrivilegeMode }[]
        revoke: PrivilegeCode[]
      },
      now: Date,
    ) =>
      client.$transaction(
        async (transaction): Promise<PrivilegeChangeResult> => {
          const rows = await transaction.privilegeGrant.findMany({
            where: { childId },
            select: {
              code: true,
              mode: true,
              revokedAt: true,
              revokedById: true,
            },
          })
          const byCode = new Map(rows.map((row) => [row.code, row]))
          const guardians = await guardianIds(transaction, childId)
          const revoked = new Set(
            changes.revoke.flatMap((code) => [code, ...dependents(code)]),
          )
          const held = new Set([
            ...rows
              .filter((row) => !row.revokedAt && !revoked.has(row.code))
              .map((row) => row.code),
            ...changes.grant.map(({ code }) => code),
          ])
          for (const { code } of changes.grant) {
            if (blockedFor(byCode.get(code), actorId, guardians))
              return { result: 'blocked', code }
            const needed =
              privilegeRequirements[code as WorkshopPrivilegeCode] ?? []
            const missing = needed.find((value) => !held.has(value))
            if (missing) return { result: 'requirement', code: missing }
          }
          for (const code of revoked) {
            if (changes.grant.some((grant) => grant.code === code)) continue
            const row = byCode.get(code)
            if (!row || row.revokedAt) continue
            if (code === 'ai.plan.propose')
              await cancelPlans(transaction, childId, now)
            await transaction.privilegeGrant.update({
              where: { childId_code: { childId, code } },
              data: { revokedAt: now, revokedById: actorId },
            })
            await transaction.privilegeEvent.create({
              data: {
                childId,
                code,
                type: 'REVOKED',
                mode: row.mode,
                actorId,
                createdAt: now,
              },
            })
          }
          for (const { code, mode } of changes.grant) {
            const row = byCode.get(code)
            if (row && !row.revokedAt && row.mode === mode) continue
            const active = row && !row.revokedAt
            await transaction.privilegeGrant.upsert({
              where: { childId_code: { childId, code } },
              create: {
                childId,
                code,
                mode,
                grantedById: actorId,
                grantedAt: now,
              },
              update: active
                ? { mode }
                : {
                    mode,
                    grantedById: actorId,
                    grantedAt: now,
                    revokedAt: null,
                    revokedById: null,
                  },
            })
            await transaction.privilegeEvent.create({
              data: {
                childId,
                code,
                type: active ? 'CHANGED' : 'GRANTED',
                mode,
                actorId,
                createdAt: now,
              },
            })
          }
          return { result: 'saved' }
        },
      ),
    /**
     * Opens the assistant to a child (ADR 0006, T5) for the guardian
     * `actorId`: `ai.chat` with one of its own keys in `config`, its
     * consent to `noticeVersion`, and the reads of tier 2 that `reads`
     * names, in the same mode; the other reads are revoked. The child's
     * agreement is kept while the notice stays the same, and asked again
     * for a new one or a new grant. Nothing is written when the key is not
     * the guardian's, the child's birth month is unknown or too young for
     * the mode AUTONOMOUS (`autonomyAllowed`), or a code is
     * blocked by the other guardian. Every change is journaled.
     */
    grantAssistant: (
      childId: string,
      actorId: string,
      grant: {
        credentialId: string
        mode: PrivilegeMode
        reads: readonly PrivilegeCode[]
        /**
         * The plans of tier 4 (T6): `ai.plan.propose` with its `config`,
         * opened with the read of the projects only; null revokes it.
         */
        plan?: { selfApply: boolean } | null
        noticeVersion: string
        /** Whether the child's birth month allows the mode AUTONOMOUS. */
        autonomyAllowed: (birth: BirthMonth) => boolean
      } & {
        /**
         * The tools of tier 5 (`gatedAssistantTools`): the templates (T7) and
         * the print slip (T8), each opened with its workshop code only;
         * false revokes it.
         */
        [Key in GatedAssistantTool]?: boolean
      },
      now: Date,
    ) =>
      client.$transaction(
        async (transaction): Promise<AssistantGrantResult> => {
          const owned = await transaction.providerCredential.count({
            where: { id: grant.credentialId, ownerId: actorId },
          })
          if (!owned) return { result: 'credential' }
          const child = await transaction.user.findUniqueOrThrow({
            where: { id: childId },
            select: { birthYear: true, birthMonth: true },
          })
          if (child.birthYear === null || child.birthMonth === null)
            return { result: 'birth' }
          // Adding steps alone is autonomy too (A3).
          if (
            (grant.mode === 'AUTONOMOUS' || grant.plan?.selfApply) &&
            !grant.autonomyAllowed({
              year: child.birthYear,
              month: child.birthMonth,
            })
          )
            return { result: 'autonomy' }
          const rows = await transaction.privilegeGrant.findMany({
            where: { childId },
            select: {
              code: true,
              mode: true,
              revokedAt: true,
              revokedById: true,
              noticeVersion: true,
              childAssentAt: true,
            },
          })
          const byCode = new Map(rows.map((row) => [row.code, row]))
          const holds = (code: string) => {
            const row = byCode.get(code)
            return Boolean(row && !row.revokedAt)
          }
          // A read opens only with the workshop code it reads: the others
          // stay closed (ADR 0006, T5).
          const reads = childReadCodes.filter(
            (code) =>
              grant.reads.includes(code) &&
              assistantRequirements[code].every(
                (needed) => needed === 'ai.chat' || holds(needed),
              ),
          )
          // The plans need the read of the projects by the assistant.
          const plan =
            grant.plan && reads.includes('ai.projects.read') ? grant.plan : null
          const guardians = await guardianIds(transaction, childId)
          // A tool of tier 5 needs its workshop code (the upload of the
          // templates, the read of the library for the slip): a grant that
          // asks one without it is refused, not trimmed.
          const gated = gatedAssistantKeys.filter((key) => grant[key])
          const missing = gated.find(
            (key) => !holds(gatedAssistantTools[key].needs),
          )
          if (missing) return { result: 'tier-five', tool: missing }
          const wanted = [
            'ai.chat',
            ...reads,
            ...(plan ? ['ai.plan.propose'] : []),
            ...gated.map((key) => gatedAssistantTools[key].code),
          ]
          const blocked = wanted.find((code) =>
            blockedFor(byCode.get(code), actorId, guardians),
          )
          if (blocked) return { result: 'blocked', code: blocked }
          const journal = (
            code: string,
            type: 'GRANTED' | 'CHANGED' | 'REVOKED',
            mode: PrivilegeMode,
          ) =>
            transaction.privilegeEvent.create({
              data: { childId, code, type, mode, actorId, createdAt: now },
            })
          for (const code of childAssistantCodes) {
            if (code === 'ai.chat') continue
            const row = byCode.get(code)
            if (wanted.includes(code) || !row || row.revokedAt) continue
            if (code === 'ai.plan.propose')
              await cancelPlans(transaction, childId, now)
            await transaction.privilegeGrant.update({
              where: { childId_code: { childId, code } },
              data: { revokedAt: now, revokedById: actorId },
            })
            await journal(code, 'REVOKED', row.mode)
          }
          const chat = byCode.get('ai.chat')
          const active = Boolean(chat && !chat.revokedAt)
          // A new notice, or a new grant, asks the child's agreement again.
          const assent =
            active && chat?.noticeVersion === grant.noticeVersion
              ? (chat.childAssentAt ?? null)
              : null
          const chatData = {
            mode: grant.mode,
            config: { credentialId: grant.credentialId },
            noticeVersion: grant.noticeVersion,
            consentAt: now,
            childAssentAt: assent,
            grantedById: actorId,
          }
          await grantCode(
            transaction,
            childId,
            'ai.chat',
            chatData,
            active,
            now,
          )
          await journal('ai.chat', active ? 'CHANGED' : 'GRANTED', grant.mode)
          for (const code of reads) {
            const row = byCode.get(code)
            const held = holds(code)
            if (held && row?.mode === grant.mode) {
              // The key's owner serves the reads too.
              await transaction.privilegeGrant.update({
                where: { childId_code: { childId, code } },
                data: { grantedById: actorId },
              })
              continue
            }
            await grantCode(
              transaction,
              childId,
              code,
              { mode: grant.mode, grantedById: actorId },
              held,
              now,
            )
            await journal(code, held ? 'CHANGED' : 'GRANTED', grant.mode)
          }
          /** Grants `code` in the grant's mode, and journals it. */
          const grantAndJournal = async (
            code: string,
            config?: Prisma.InputJsonValue,
          ) => {
            const held = holds(code)
            await grantCode(
              transaction,
              childId,
              code,
              {
                mode: grant.mode,
                ...(config !== undefined && { config }),
                grantedById: actorId,
              },
              held,
              now,
            )
            await journal(code, held ? 'CHANGED' : 'GRANTED', grant.mode)
          }
          if (plan)
            await grantAndJournal('ai.plan.propose', {
              selfApply: plan.selfApply,
            })
          for (const key of gated)
            await grantAndJournal(gatedAssistantTools[key].code)
          return { result: 'saved' }
        },
      ),
    /**
     * The child's own agreement to the notice of its `ai.chat`, on its own
     * account: false when no grant in force names this version.
     */
    async assentAssistant(childId: string, noticeVersion: string, now: Date) {
      const result = await client.privilegeGrant.updateMany({
        where: { childId, code: 'ai.chat', revokedAt: null, noticeVersion },
        data: { childAssentAt: now },
      })
      return result.count === 1
    },
    /** The parent codes set by the approved adults `ids`, as hashes. */
    parentCodes: async (ids: readonly string[]) =>
      (
        await client.user.findMany({
          where: {
            id: { in: [...ids] },
            role: 'PARENT',
            status: 'ACTIVE',
            parentCodeHash: { not: null },
          },
          select: { id: true, parentCodeHash: true },
          orderBy: { id: 'asc' },
        })
      ).map(({ id, parentCodeHash }) => ({ id, hash: parentCodeHash! })),
    parentCodeState: (adultId: string) =>
      client.user.findUniqueOrThrow({
        where: { id: adultId },
        select: { parentCodeSetAt: true },
      }),
    async setParentCode(adultId: string, hash: string, now: Date) {
      await client.user.update({
        where: { id: adultId },
        data: { parentCodeHash: hash, parentCodeSetAt: now },
      })
      return now
    },
    /** Lifts the caller's own revocation, so the other guardian may grant. */
    async liftBlock(childId: string, actorId: string, code: string) {
      const result = await client.privilegeGrant.updateMany({
        where: {
          childId,
          code,
          revokedById: actorId,
          revokedAt: { not: null },
        },
        data: { revokedById: null },
      })
      return result.count === 1
    },
    /**
     * Records that the adult `adultId` started the print of a library
     * file for `childId` (ADR 0006, T8): its name is kept with it.
     */
    recordPrintLaunch: (
      launch: {
        childId: string
        adultId: string
        artifactId: string
        filename: string
      },
      now: Date,
    ) =>
      client.printLaunch.create({
        data: { ...launch, createdAt: now },
        select: printLaunchFields,
      }),
    /** One page of the prints started for a child, newest first. */
    printLaunches: (childId: string, skip: number, take: number) =>
      client.printLaunch.findMany({
        where: { childId },
        select: printLaunchFields,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take,
      }),
    /** One page of the journal of a child, newest first. */
    journal: (childId: string, skip: number, take: number) =>
      client.privilegeEvent.findMany({
        where: { childId },
        select: {
          id: true,
          type: true,
          code: true,
          mode: true,
          createdAt: true,
          actor: { select: { displayName: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take,
      }),
    /**
     * Journals a request refused for want of `code`, at most once an hour
     * per child and code, so that a screen retrying does not flood it.
     */
    async recordDenied(childId: string, code: string, now: Date) {
      const key = `${childId}:${code}`
      const since = now.getTime() - deniedEveryMs
      if ((lastDenied.get(key) ?? -Infinity) > since) return
      if (lastDenied.size >= 1000)
        for (const [name, at] of lastDenied)
          if (at <= since) lastDenied.delete(name)
      // After a restart, the journal itself tells the last refusal.
      const recent = await client.privilegeEvent.findFirst({
        where: {
          childId,
          code,
          type: 'USED_DENIED',
          createdAt: { gt: new Date(since) },
        },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
      })
      if (recent) {
        lastDenied.set(key, recent.createdAt.getTime())
        return
      }
      await client.privilegeEvent.create({
        data: { childId, code, type: 'USED_DENIED', createdAt: now },
      })
      lastDenied.set(key, now.getTime())
    },
    async setChildBirth(childId: string, birth: BirthMonth) {
      await client.user.update({
        where: { id: childId },
        data: birthColumns(birth),
      })
    },
    /**
     * Creates an approved account from the CLI: the operator, an adult of
     * its household, or a child linked to `guardianId` with `grants` in
     * AUTONOMOUS mode. Null when the email or identifier is taken.
     */
    async createActive(
      account:
        | { role: 'PARENT'; email: string; operator: boolean }
        | {
            role: 'CHILD'
            username: string
            guardianId: string
            birth: BirthMonth | null
            grants: readonly WorkshopPrivilegeCode[]
          },
      fields: {
        displayName: string
        passwordHash: string
        householdId: string | null
      },
      now: Date,
    ) {
      try {
        return await client.$transaction(async (transaction) => {
          const created = await transaction.user.create({
            data: {
              ...fields,
              ...accountColumns(account),
              isOperator: account.role === 'PARENT' && account.operator,
              status: 'ACTIVE',
              createdAt: now,
            },
            select: { id: true },
          })
          if (account.role === 'CHILD') {
            await transaction.guardianLink.create({
              data: {
                childId: created.id,
                guardianId: account.guardianId,
                status: 'ACTIVE',
                activatedAt: now,
              },
            })
            for (const code of account.grants)
              await writeGrant(
                transaction,
                created.id,
                code,
                account.guardianId,
                now,
              )
          }
          return created
        })
      } catch (error) {
        if (isUniqueViolation(error)) return null
        throw error
      }
    },
    /** Households of the accounts, for a first operator after migration. */
    listHouseholds: async () =>
      (
        await client.user.findMany({
          where: { householdId: { not: null } },
          distinct: ['householdId'],
          select: { householdId: true },
        })
      ).flatMap(({ householdId }) => (householdId ? [householdId] : [])),
    /**
     * Links an ACTIVE child to an approved adult (CLI), without any
     * privilege: the adult grants them from its family page. The child's
     * grants and journal stay as they were.
     */
    linkChild: (username: string, guardianId: string, now: Date) =>
      client.$transaction(async (transaction): Promise<LinkChildResult> => {
        const child = await transaction.user.findFirst({
          where: { username, role: 'CHILD', status: 'ACTIVE' },
          select: { id: true },
        })
        if (!child) return 'missing-child'
        const guardian = await transaction.user.count({
          where: { id: guardianId, role: 'PARENT', status: 'ACTIVE' },
        })
        if (!guardian) return 'missing-guardian'
        const guardians = await guardianIds(transaction, child.id)
        if (guardians.includes(guardianId)) return 'already-linked'
        if (guardians.length >= 2) return 'limit'
        // A former link of this adult, revoked or pending, gives way.
        await transaction.guardianLink.deleteMany({
          where: { childId: child.id, guardianId },
        })
        await transaction.guardianLink.create({
          data: {
            childId: child.id,
            guardianId,
            status: 'ACTIVE',
            activatedAt: now,
          },
        })
        return 'linked'
      }),
    /**
     * Gives the operator flag to the approved adult `adultId`, and takes
     * it from any other account: one operator per instance.
     */
    setOperator: (adultId: string) =>
      client.$transaction(async (transaction) => {
        const adult = await transaction.user.count({
          where: { id: adultId, role: 'PARENT', status: 'ACTIVE' },
        })
        if (!adult) return false
        await transaction.user.updateMany({
          where: { isOperator: true, id: { not: adultId } },
          data: { isOperator: false },
        })
        await transaction.user.update({
          where: { id: adultId },
          data: { isOperator: true },
        })
        return true
      }),
    /** Approved accounts of a household, for the directory. */
    listHousehold: (householdId: string | null, ids?: string[]) =>
      client.user.findMany({
        where: {
          status: 'ACTIVE',
          ...(ids ? { id: { in: ids } } : { householdId }),
        },
        select: profile,
        orderBy: [{ displayName: 'asc' }, { id: 'asc' }],
      }),
    /**
     * Daily purge: accounts pending for 30 days with their data (the
     * accounts from before the migration have no date and are all
     * approved), expired invitations, and the journal and the prints
     * started older than a year.
     */
    purge: (now: Date) =>
      client.$transaction(async (transaction) => {
        const accounts = await transaction.user.deleteMany({
          where: {
            status: { in: ['PENDING_APPROVAL', 'PENDING_CLAIM'] },
            createdAt: { lte: new Date(now.getTime() - pendingRetentionMs) },
          },
        })
        const invitations = await transaction.guardianLink.deleteMany({
          where: { status: 'PENDING', inviteExpiresAt: { lte: now } },
        })
        const yearAgo = new Date(now.getTime() - journalRetentionMs)
        const events = await transaction.privilegeEvent.deleteMany({
          where: { createdAt: { lte: yearAgo } },
        })
        // The prints started are kept as long as the journal (T8).
        const prints = await transaction.printLaunch.deleteMany({
          where: { createdAt: { lte: yearAgo } },
        })
        return {
          accounts: accounts.count,
          invitations: invitations.count,
          events: events.count,
          prints: prints.count,
        }
      }),
  }
}

export type AccountsRepository = ReturnType<typeof createAccountsRepository>
