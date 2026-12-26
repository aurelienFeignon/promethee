import { createHash, randomInt } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  birthMonthSchema,
  childSchema,
  childrenSchema,
  claimSchema,
  devicesSchema,
  errorSchema,
  formatInvitationCode,
  invitationAlphabet,
  invitationDays,
  invitationLength,
  invitationSchema,
  journalSchema,
  normalizeInvitationCode,
  oversightSchema,
  pageQuerySchema,
  pendingAdultsSchema,
  privilegeChangesSchema,
  privilegeCodeSchema,
  isAssistantCode,
  isPrivilegeCode,
  reconfirmationSchema,
  assistantAssentSchema,
  assistantGrantSchema,
  assistantNoticeVersion,
  childReadCodes,
  parentCodeInputSchema,
  parentCodeStateSchema,
  printLaunchesSchema,
  gatedAssistantKeys,
  gatedAssistantTools,
} from '@promethee/contracts'
import type { Device } from '@promethee/contracts'
import type { AccountsRepository, AuthRepository } from '@promethee/database'
import { credentialOf, planOf } from '../access/access.js'
import { serializePrintLaunch } from '../print/serialize.js'
import {
  accountAge,
  autonomyAllowed,
  birthOf,
  effectiveMode,
  isChildBirth,
} from '../auth/age.js'
import {
  createAttemptLimiter,
  refuseAttempt,
  takeAll,
} from '../auth/attempts.js'
import { hashPassword } from '../auth/password.js'
import type { Reconfirmations } from '../auth/reconfirmations.js'
import type { Authenticated } from '../auth/routes.js'

interface Options {
  accounts: AccountsRepository
  auth: AuthRepository
  authOf: (request: FastifyRequest) => Authenticated
  /** Shared with the keyring, which asks for them too. */
  reconfirmations: Reconfirmations
  /** Checks the signed-in adult's password; false once it has replied. */
  confirmPassword: (
    request: FastifyRequest,
    reply: FastifyReply,
    password: string,
  ) => Promise<boolean>
  toDevice: (
    device: { id: string; name: string; createdAt: Date; lastUsedAt: Date },
    currentId?: string,
  ) => Device
  /** Tells the assistant that a child's access changed (T5). */
  /** A right, a key, a device or an account changed (T5). */
  accessChanged: (accountId?: string) => void
}

type ChildRecord = NonNullable<
  Awaited<ReturnType<AccountsRepository['getChild']>>
>
type JournalRecord = Awaited<ReturnType<AccountsRepository['journal']>>[number]

const journalPageSize = 50
const day = 24 * 60 * 60 * 1000

/** Random invitation code and the SHA-256 kept of it. */
function newInvitation(now: Date) {
  let code = ''
  for (let index = 0; index < invitationLength; index++)
    code += invitationAlphabet[randomInt(invitationAlphabet.length)]
  return {
    code,
    hash: invitationHash(code),
    expiresAt: new Date(now.getTime() + invitationDays * day),
  }
}

const invitationHash = (code: string) =>
  createHash('sha256').update(`invitation:${code}`).digest('hex')

/** The tier of a child's assistant: 2 once any read is held. */
const tierOf = (reads: readonly string[]) => (reads.length ? 2 : 1)

/** The assistant opened to a child, as a guardian sees it (T5). */
function serializeAssistant(child: ChildRecord, viewerId: string, now: Date) {
  const held = child.privileges.filter((row) => !row.revokedAt)
  const chat = held.find(({ code }) => code === 'ai.chat')
  if (!chat) return null
  const reads = held
    .map(({ code }) => code)
    .filter((code) => (childReadCodes as readonly string[]).includes(code))
    .filter(isPrivilegeCode)
  const mine = chat.grantedById === viewerId
  return {
    // The mode it works in now (A3), not the one stored.
    mode: effectiveMode(chat.mode, birthOf(child), now),
    tier: tierOf(reads) as 1 | 2,
    reads,
    plan: planOf(held),
    ...Object.fromEntries(
      gatedAssistantKeys.map((key) => [
        key,
        held.some(({ code }) => code === gatedAssistantTools[key].code),
      ]),
    ),
    grantedBy: chat.grantedBy?.displayName ?? null,
    mine,
    credentialId: mine ? credentialOf(chat.config) : null,
    noticeVersion: chat.noticeVersion,
    noticeCurrent: chat.noticeVersion === assistantNoticeVersion,
    consentAt: chat.consentAt?.toISOString() ?? null,
    childAssentAt: chat.childAssentAt?.toISOString() ?? null,
  }
}

/** The child as its guardians see it; the birth month stays inside. */
function serializeChild(child: ChildRecord, viewerId: string, now: Date) {
  return {
    assistant: serializeAssistant(child, viewerId, now),
    id: child.id,
    displayName: child.displayName,
    username: child.username,
    age: accountAge(child, now),
    autonomyAllowed: autonomyAllowed(birthOf(child), now),
    guardians: child.guardians.flatMap(({ guardian }) =>
      guardian ? [guardian] : [],
    ),
    privileges: serializeGrants(child.privileges),
    blocks: child.privileges.flatMap((row) =>
      row.revokedAt &&
      row.revokedById &&
      row.revokedBy &&
      isPrivilegeCode(row.code)
        ? [
            {
              code: row.code,
              by: row.revokedBy.displayName,
              mine: row.revokedById === viewerId,
            },
          ]
        : [],
    ),
  }
}

function serializeGrants(rows: ChildRecord['privileges']) {
  return rows.flatMap((row) =>
    !row.revokedAt && isPrivilegeCode(row.code)
      ? [
          {
            code: row.code,
            mode: row.mode,
            grantedAt: row.grantedAt.toISOString(),
            grantedBy: row.grantedBy?.displayName ?? null,
          },
        ]
      : [],
  )
}

/**
 * A page of a journal, newest first: `read` takes one row more than the
 * page, which says whether another page follows.
 */
async function pageOf<Row, Entry>(
  read: (skip: number, take: number) => Promise<Row[]>,
  page: number,
  serialize: (rows: Row[]) => Entry[],
) {
  const rows = await read((page - 1) * journalPageSize, journalPageSize + 1)
  return {
    entries: serialize(rows.slice(0, journalPageSize)),
    hasMore: rows.length > journalPageSize,
  }
}

const serializeJournal = (records: JournalRecord[]) =>
  records.flatMap((record) =>
    isPrivilegeCode(record.code)
      ? [
          {
            id: record.id,
            type: record.type,
            code: record.code,
            mode: record.mode,
            actor: record.actor?.displayName ?? null,
            at: record.createdAt.toISOString(),
          },
        ]
      : [],
  )

const forbidden = (reply: FastifyReply) =>
  reply.status(403).send({ error: { code: 'FORBIDDEN' } })

const childParams = z.object({ childId: z.uuid() })

/**
 * Sign-up follow-up, approval, claim, guardianship and privileges of the
 * children (ADR 0003, amendment of 25/12/2026). The access hook has checked
 * the rule of each route; the handlers check the link to the child.
 */
export const accountsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  {
    accounts,
    auth,
    authOf,
    reconfirmations,
    confirmPassword,
    toDevice,
    accessChanged,
  },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  // Codes typed, by adult and by source address (ADR 0003).
  const claimLimit = { limit: 10, windowMs: 15 * 60_000 }
  const claimsByAdult = createAttemptLimiter(claimLimit)
  const claimsByAddress = createAttemptLimiter(claimLimit)

  /** The child after a change, as the guardian who made it sees it. */
  async function sendChild(
    request: FastifyRequest,
    reply: FastifyReply,
    childId: string,
  ) {
    const child = await accounts.getChild(childId)
    if (!child) return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
    return reply
      .status(200)
      .send(serializeChild(child, authOf(request).actor.id, new Date()))
  }

  /** A page of the journal of a child, newest first. */
  const journalPage = (childId: string, page: number) =>
    pageOf(
      (skip, take) => accounts.journal(childId, skip, take),
      page,
      serializeJournal,
    )

  /**
   * A page of the prints started for a child, newest first (T8): the
   * journal « who started », alike for the child and its guardians.
   */
  const printLaunchPage = (childId: string, page: number) =>
    pageOf(
      (skip, take) => accounts.printLaunches(childId, skip, take),
      page,
      (records) => records.map(serializePrintLaunch),
    )

  /** Opens an invitation with `open`; false refuses it with `refuse`. */
  async function sendInvitation(
    open: (hash: string, expiresAt: Date) => Promise<boolean>,
    refuse: () => FastifyReply,
  ) {
    const invitation = newInvitation(new Date())
    if (!(await open(invitation.hash, invitation.expiresAt))) return refuse()
    return {
      code: formatInvitationCode(invitation.code),
      expiresAt: invitation.expiresAt.toISOString(),
    }
  }

  app.post(
    '/me/invitation',
    {
      schema: {
        response: { 200: invitationSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      return sendInvitation(
        (hash, expiresAt) =>
          accounts.openChildInvitation(actor.id, hash, expiresAt),
        () => forbidden(reply),
      )
    },
  )

  app.get(
    '/accounts/pending',
    {
      schema: {
        response: {
          200: pendingAdultsSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async () =>
      (await accounts.listPendingAdults()).map((adult) => ({
        id: adult.id,
        displayName: adult.displayName,
        email: adult.email ?? '',
        createdAt: (adult.createdAt ?? new Date(0)).toISOString(),
      })),
  )

  const accountParams = z.object({ id: z.uuid() })
  app.post(
    '/accounts/:id/approval',
    {
      schema: {
        params: accountParams,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      if (
        !actor.householdId ||
        !(await accounts.approveAdult(request.params.id, actor.householdId))
      )
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return reply.status(204).send()
    },
  )

  app.delete(
    '/accounts/:id',
    {
      schema: {
        params: accountParams,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      if (!(await accounts.refuseAdult(request.params.id)))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      accessChanged(request.params.id)
      return reply.status(204).send()
    },
  )

  app.post(
    '/auth/reconfirm',
    {
      bodyLimit: 1024,
      schema: {
        body: z.object({ password: z.string().min(1).max(256) }).strict(),
        response: {
          200: reconfirmationSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      if (!(await confirmPassword(request, reply, request.body.password)))
        return reply
      const until = reconfirmations.confirm(authOf(request).credential)
      return { until: new Date(until).toISOString() }
    },
  )

  app.post(
    '/guardianship/claims',
    {
      bodyLimit: 1024,
      schema: {
        body: claimSchema,
        response: {
          200: childSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
          429: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const attempt = takeAll([
        [claimsByAdult, actor.id],
        [claimsByAddress, request.ip],
      ])
      if (!attempt.allowed) return refuseAttempt(reply, attempt)
      const code = normalizeInvitationCode(request.body.code)
      const result = await accounts.claim(
        actor.id,
        // A code of the wrong shape still counts as a wrong code.
        invitationHash(code ?? `invalid:${request.body.code}`),
        new Date(),
      )
      if (result.result === 'invalid')
        return reply.status(400).send({ error: { code: 'INVALID_INVITATION' } })
      if (result.result === 'limit')
        return reply.status(409).send({ error: { code: 'GUARDIAN_LIMIT' } })
      return sendChild(request, reply, result.childId)
    },
  )

  app.get(
    '/children',
    {
      schema: {
        response: { 200: childrenSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request) => {
      const { actor } = authOf(request)
      const now = new Date()
      return (await accounts.listChildren(actor.id)).map((child) =>
        serializeChild(child, actor.id, now),
      )
    },
  )

  app.put(
    '/children/:childId/birth',
    {
      bodyLimit: 1024,
      schema: {
        params: childParams,
        body: birthMonthSchema,
        response: {
          200: childSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId } = request.params
      if (!isChildBirth(request.body, new Date()))
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      await accounts.setChildBirth(childId, request.body)
      // The age changes the mode of the assistant (A3): its turns are
      // checked again.
      accessChanged(childId)
      return sendChild(request, reply, childId)
    },
  )

  app.patch(
    '/children/:childId/privileges',
    {
      bodyLimit: 8192,
      schema: {
        params: childParams,
        body: privilegeChangesSchema,
        response: {
          200: childSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId } = request.params
      const { actor, credential } = authOf(request)
      const { grant, revoke } = request.body
      const granted = grant.map(({ code }) => code)
      if (
        new Set(granted).size !== granted.length ||
        granted.some((code) => revoke.includes(code))
      )
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      // Granting asks for the password again, valid 10 minutes; revoking
      // never waits (ADR 0003).
      if (grant.length && !reconfirmations.isFresh(credential))
        return reply.status(403).send({ error: { code: 'REAUTH_REQUIRED' } })
      // The assistant does not exist yet, and WITH_ADULT comes with the
      // parent code in T5.
      const unavailable = grant.find(
        ({ code, mode }) => isAssistantCode(code) || mode !== 'AUTONOMOUS',
      )
      if (unavailable)
        return reply.status(409).send({
          error: {
            code: 'FEATURE_UNAVAILABLE',
            params: { privilege: unavailable.code },
          },
        })
      const result = await accounts.changePrivileges(
        childId,
        actor.id,
        { grant, revoke },
        new Date(),
      )
      if (result.result === 'blocked')
        return reply.status(409).send({
          error: {
            code: 'PRIVILEGE_BLOCKED',
            params: { privilege: result.code },
          },
        })
      if (result.result === 'requirement')
        return reply.status(400).send({
          error: {
            code: 'INVALID_REQUEST',
            params: { privilege: result.code },
          },
        })
      // A revocation cuts a turn under way at once.
      if (revoke.length) accessChanged(childId)
      return sendChild(request, reply, childId)
    },
  )

  // The parent opens the assistant to its child (ADR 0006, T5) with one of
  // its own keys, after the reconfirmation of its password, consenting to
  // the current notice. The reads of tier 2 follow the workshop codes the
  // child holds.
  app.put(
    '/children/:childId/assistant',
    {
      bodyLimit: 1024,
      schema: {
        params: childParams,
        body: assistantGrantSchema,
        response: {
          200: childSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId } = request.params
      const { actor, credential } = authOf(request)
      const { credentialId, mode, tier, plan, noticeVersion } = request.body
      if (!reconfirmations.isFresh(credential))
        return reply.status(403).send({ error: { code: 'REAUTH_REQUIRED' } })
      if (noticeVersion !== assistantNoticeVersion)
        return reply.status(409).send({ error: { code: 'NOTICE_OUTDATED' } })
      // Tier 2 asks every read: the repository keeps those whose workshop
      // code the child holds.
      const reads = tier === 2 ? childReadCodes : []
      const result = await accounts.grantAssistant(
        childId,
        actor.id,
        {
          credentialId,
          mode,
          reads,
          plan: plan ?? null,
          ...Object.fromEntries(
            gatedAssistantKeys.map((key) => [key, request.body[key] ?? false]),
          ),
          noticeVersion,
          autonomyAllowed: (birth) => autonomyAllowed(birth, new Date()),
        },
        new Date(),
      )
      if (result.result === 'credential')
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      if (result.result === 'birth')
        return reply.status(409).send({ error: { code: 'BIRTH_REQUIRED' } })
      if (result.result === 'autonomy')
        return reply.status(409).send({ error: { code: 'AUTONOMY_AGE' } })
      if (result.result === 'tier-five')
        return reply
          .status(409)
          .send({ error: { code: gatedAssistantTools[result.tool].error } })
      if (result.result === 'blocked')
        return reply.status(409).send({
          error: {
            code: 'PRIVILEGE_BLOCKED',
            params: { privilege: result.code },
          },
        })
      // A change of key or of mode applies to the turn under way too.
      accessChanged(childId)
      return sendChild(request, reply, childId)
    },
  )

  // The child's own agreement, on its own account (ADR 0003, « Consentement
  // conjoint »), to the version of the notice its parent agreed to.
  app.post(
    '/me/assistant/assent',
    {
      bodyLimit: 1024,
      schema: {
        body: assistantAssentSchema,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { noticeVersion } = request.body
      if (
        noticeVersion !== assistantNoticeVersion ||
        !(await accounts.assentAssistant(
          authOf(request).actor.id,
          noticeVersion,
          new Date(),
        ))
      )
        return reply.status(409).send({ error: { code: 'NOTICE_OUTDATED' } })
      return reply.status(204).send()
    },
  )

  // The adult's parent code (ADR 0003, « Présence de l’adulte »): set or
  // replaced after the reconfirmation of the password; only its hash is
  // kept, and it is never shown again.
  const parentCodeState = async (adultId: string) => {
    const { parentCodeSetAt } = await accounts.parentCodeState(adultId)
    return {
      set: parentCodeSetAt !== null,
      setAt: parentCodeSetAt?.toISOString() ?? null,
    }
  }
  app.get(
    '/me/parent-code',
    {
      schema: {
        response: {
          200: parentCodeStateSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    (request) => parentCodeState(authOf(request).actor.id),
  )
  app.put(
    '/me/parent-code',
    {
      bodyLimit: 1024,
      schema: {
        body: parentCodeInputSchema,
        response: {
          200: parentCodeStateSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { actor, credential } = authOf(request)
      if (!reconfirmations.isFresh(credential))
        return reply.status(403).send({ error: { code: 'REAUTH_REQUIRED' } })
      await accounts.setParentCode(
        actor.id,
        await hashPassword(request.body.code),
        new Date(),
      )
      return parentCodeState(actor.id)
    },
  )

  app.delete(
    '/children/:childId/privileges/:code/block',
    {
      schema: {
        params: childParams.extend({ code: privilegeCodeSchema }),
        response: {
          200: childSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId, code } = request.params
      if (!(await accounts.liftBlock(childId, authOf(request).actor.id, code)))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      return sendChild(request, reply, childId)
    },
  )

  app.post(
    '/children/:childId/invitations',
    {
      schema: {
        params: childParams,
        response: {
          200: invitationSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          409: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId } = request.params
      const { actor } = authOf(request)
      return sendInvitation(
        (hash, expiresAt) =>
          accounts.openGuardianInvitation(childId, actor.id, hash, expiresAt),
        () => reply.status(409).send({ error: { code: 'GUARDIAN_LIMIT' } }),
      )
    },
  )

  const journalQuery = z.object({ page: pageQuerySchema })
  app.get(
    '/children/:childId/journal',
    {
      schema: {
        params: childParams,
        querystring: journalQuery,
        response: {
          200: journalSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) => journalPage(request.params.childId, request.query.page),
  )

  app.get(
    '/children/:childId/print-launches',
    {
      schema: {
        params: childParams,
        querystring: journalQuery,
        response: {
          200: printLaunchesSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) =>
      printLaunchPage(request.params.childId, request.query.page),
  )

  app.get(
    '/children/:childId/devices',
    {
      schema: {
        params: childParams,
        response: {
          200: devicesSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) =>
      (await auth.listDevices(request.params.childId, new Date())).map(
        (device) => toDevice(device),
      ),
  )

  app.delete(
    '/children/:childId/devices/:id',
    {
      schema: {
        params: childParams.extend({ id: z.uuid() }),
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { childId, id } = request.params
      if (!(await auth.revokeDevice(childId, id, new Date())))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
      accessChanged(childId)
      return reply.status(204).send()
    },
  )

  // « What your parents see »: the child's own privileges and journal,
  // exactly as its guardians read them.
  app.get(
    '/me/oversight',
    {
      schema: {
        response: { 200: oversightSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const child = await accounts.getChild(actor.id)
      if (!child) return forbidden(reply)
      return {
        guardians: child.guardians.flatMap(({ guardian }) =>
          guardian ? [{ displayName: guardian.displayName }] : [],
        ),
        privileges: serializeGrants(child.privileges),
      }
    },
  )

  app.get(
    '/me/journal',
    {
      schema: {
        querystring: journalQuery,
        response: {
          200: journalSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) =>
      journalPage(authOf(request).actor.id, request.query.page),
  )

  app.get(
    '/me/print-launches',
    {
      schema: {
        querystring: journalQuery,
        response: {
          200: printLaunchesSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) =>
      printLaunchPage(authOf(request).actor.id, request.query.page),
  )
}
