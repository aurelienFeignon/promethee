import { createHash, randomInt } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  assistantPrivilegeCodes,
  birthMonthSchema,
  childAgeRange,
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
  privilegeCodes,
  reconfirmationMinutes,
  reconfirmationSchema,
} from '@promethee/contracts'
import type { Device, PrivilegeCode } from '@promethee/contracts'
import type { AccountsRepository, AuthRepository } from '@promethee/database'
import { accountAge, ageAt } from '../auth/age.js'
import { createAttemptLimiter } from '../auth/attempts.js'
import type { Authenticated } from '../auth/routes.js'

interface Options {
  accounts: AccountsRepository
  auth: AuthRepository
  authOf: (request: FastifyRequest) => Authenticated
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
}

type ChildRecord = NonNullable<
  Awaited<ReturnType<AccountsRepository['getChild']>>
>
type JournalRecord = Awaited<ReturnType<AccountsRepository['journal']>>[number]

const journalPageSize = 50
const day = 24 * 60 * 60 * 1000
const known = new Set<string>(privilegeCodes)
const assistant = new Set<string>(assistantPrivilegeCodes)

/** A stored code is one of the closed list (ADR 0003). */
const isCode = (code: string): code is PrivilegeCode => known.has(code)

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

/** The child as its guardians see it; the birth month stays inside. */
function serializeChild(child: ChildRecord, viewerId: string, now: Date) {
  return {
    id: child.id,
    displayName: child.displayName,
    username: child.username,
    age: accountAge(child, now),
    guardians: child.guardians.flatMap(({ guardian }) =>
      guardian ? [guardian] : [],
    ),
    privileges: serializeGrants(child.privileges),
    blocks: child.privileges.flatMap((row) =>
      row.revokedAt && row.revokedById && row.revokedBy && isCode(row.code)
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
    !row.revokedAt && isCode(row.code)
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

function serializeJournal(records: JournalRecord[]) {
  return {
    entries: records.slice(0, journalPageSize).flatMap((record) =>
      isCode(record.code)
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
    ),
    hasMore: records.length > journalPageSize,
  }
}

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
  { accounts, auth, authOf, confirmPassword, toDevice },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  // Reconfirmations of an adult's password, by session or device key.
  const reconfirmed = new Map<string, number>()
  // Codes typed, by adult and by source address (ADR 0003).
  const claimsByAdult = createAttemptLimiter({
    limit: 10,
    windowMs: 15 * 60_000,
  })
  const claimsByAddress = createAttemptLimiter({
    limit: 10,
    windowMs: 15 * 60_000,
  })

  /** The child of the route, when the caller is one of its guardians. */
  async function guardedChild(request: FastifyRequest, childId: string) {
    const { actor } = authOf(request)
    return (await accounts.isGuardian(actor.id, childId))
      ? accounts.getChild(childId)
      : null
  }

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

  app.post(
    '/me/invitation',
    {
      schema: {
        response: { 200: invitationSchema, 401: errorSchema, 403: errorSchema },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const now = new Date()
      const invitation = newInvitation(now)
      if (
        actor.role !== 'CHILD' ||
        !(await accounts.openChildInvitation(
          actor.id,
          invitation.hash,
          invitation.expiresAt,
        ))
      )
        return forbidden(reply)
      return {
        code: formatInvitationCode(invitation.code),
        expiresAt: invitation.expiresAt.toISOString(),
      }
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
      const now = Date.now()
      for (const [key, until] of reconfirmed)
        if (until <= now) reconfirmed.delete(key)
      const until = now + reconfirmationMinutes * 60_000
      reconfirmed.set(authOf(request).credential, until)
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
      for (const attempt of [
        claimsByAdult.take(actor.id),
        claimsByAddress.take(request.ip),
      ])
        if (!attempt.allowed) {
          reply.header('Retry-After', attempt.retryAfter)
          return reply
            .status(429)
            .send({ error: { code: 'TOO_MANY_ATTEMPTS' } })
        }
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
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      const age = ageAt(request.body, new Date())
      if (age < childAgeRange.min || age > childAgeRange.max)
        return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      await accounts.setChildBirth(childId, request.body)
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
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      // Granting asks for the password again, valid 10 minutes; revoking
      // never waits (ADR 0003).
      if (grant.length && !((reconfirmed.get(credential) ?? 0) > Date.now()))
        return reply.status(403).send({ error: { code: 'REAUTH_REQUIRED' } })
      // The assistant does not exist yet, and WITH_ADULT comes with the
      // parent code in T5.
      const unavailable = grant.find(
        ({ code, mode }) => assistant.has(code) || mode !== 'AUTONOMOUS',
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
      return sendChild(request, reply, childId)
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
      if (!(await guardedChild(request, childId))) return forbidden(reply)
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
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      const invitation = newInvitation(new Date())
      if (
        !(await accounts.openGuardianInvitation(
          childId,
          authOf(request).actor.id,
          invitation.hash,
          invitation.expiresAt,
        ))
      )
        return reply.status(409).send({ error: { code: 'GUARDIAN_LIMIT' } })
      return {
        code: formatInvitationCode(invitation.code),
        expiresAt: invitation.expiresAt.toISOString(),
      }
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
    async (request, reply) => {
      const { childId } = request.params
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      const { page } = request.query
      return serializeJournal(
        await accounts.journal(
          childId,
          (page - 1) * journalPageSize,
          journalPageSize + 1,
        ),
      )
    },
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
    async (request, reply) => {
      const { childId } = request.params
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      return (await auth.listDevices(childId, new Date())).map((device) =>
        toDevice(device),
      )
    },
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
      if (!(await guardedChild(request, childId))) return forbidden(reply)
      if (!(await auth.revokeDevice(childId, id, new Date())))
        return reply.status(404).send({ error: { code: 'NOT_FOUND' } })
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
      const child =
        actor.role === 'CHILD' && (await accounts.getChild(actor.id))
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
    async (request, reply) => {
      const { actor } = authOf(request)
      if (actor.role !== 'CHILD') return forbidden(reply)
      const { page } = request.query
      return serializeJournal(
        await accounts.journal(
          actor.id,
          (page - 1) * journalPageSize,
          journalPageSize + 1,
        ),
      )
    },
  )
}
