import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  credentialReplacementSchema,
  errorSchema,
  maxCredentialsPerAdult,
  newCredentialSchema,
  providerCredentialSchema,
  providerCredentialsSchema,
} from '@promethee/contracts'
import type { AiProvider } from '@promethee/contracts'
import type { CredentialsRepository } from '@promethee/database'
import { createAttemptLimiter, refuseAttempt } from '../auth/attempts.js'
import type { Reconfirmations } from '../auth/reconfirmations.js'
import type { Authenticated } from '../auth/routes.js'
import { errorResponses, sendError } from '../replies.js'
import type { Sealer } from './sealing.js'
import type { KeyVerifier } from './verifier.js'

export interface KeyringOptions {
  repository: CredentialsRepository
  /** Null without `AI_KEYRING_FILE`: keys are listed and deleted only. */
  sealer: Sealer | null
  verify: KeyVerifier
}

interface Options extends KeyringOptions {
  authOf: (request: FastifyRequest) => Authenticated
  reconfirmations: Reconfirmations
  /** A key deleted or replaced cuts a child's turn under way (T5). */
  accessChanged: (accountId?: string) => void
}

type Metadata = Awaited<ReturnType<CredentialsRepository['list']>>[number]

/** A credential as its owner sees it: never the key, nor a part of it. */
const serialize = (credential: Metadata) => ({
  id: credential.id,
  provider: credential.provider,
  label: credential.label,
  createdAt: credential.createdAt.toISOString(),
  verifiedAt: credential.verifiedAt.toISOString(),
})

/**
 * Keyring of an approved adult (ADR 0006, T2): its provider keys, listed
 * without the key, added and replaced after a check with the provider,
 * deleted. Adding or replacing asks for the password again (10 minutes)
 * and is limited per adult, since each try calls the provider.
 */
export const keyringRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, sealer, verify, authOf, reconfirmations, accessChanged },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  // Checks with the provider, by adult: 5 in 15 minutes.
  const checks = createAttemptLimiter({ limit: 5, windowMs: 15 * 60_000 })

  /**
   * The steps before a check, in order: a keyring key, a fresh
   * reconfirmation, then an attempt. The sealer, or null once the reply
   * is sent.
   */
  function readyToCheck(request: FastifyRequest, reply: FastifyReply) {
    const { actor, credential } = authOf(request)
    if (!sealer) {
      void sendError(reply, 409, 'FEATURE_UNAVAILABLE')
      return null
    }
    if (!reconfirmations.isFresh(credential)) {
      void sendError(reply, 403, 'REAUTH_REQUIRED')
      return null
    }
    const attempt = checks.take(actor.id)
    if (!attempt.allowed) {
      void refuseAttempt(reply, attempt)
      return null
    }
    return sealer
  }

  /** Checks the key with its provider; false once the refusal is sent. */
  async function verified(
    request: FastifyRequest,
    reply: FastifyReply,
    provider: AiProvider,
    apiKey: string,
  ) {
    const check = await verify(provider, apiKey, request.log)
    if (check === 'valid') return true
    if (check === 'refused') sendError(reply, 400, 'CREDENTIAL_REFUSED')
    else sendError(reply, 503, 'VERIFICATION_UNAVAILABLE')
    return false
  }

  app.get(
    '/provider-credentials',
    {
      schema: {
        response: {
          200: providerCredentialsSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request) =>
      (await repository.list(authOf(request).actor.id)).map(serialize),
  )

  app.post(
    '/provider-credentials',
    {
      bodyLimit: 2048,
      schema: {
        body: newCredentialSchema,
        response: { 201: providerCredentialSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const { provider, label, apiKey } = request.body
      const limited = () =>
        sendError(reply, 409, 'CREDENTIAL_LIMIT', {
          limit: maxCredentialsPerAdult,
        })
      // A first count spares the provider call; the store counts again.
      if ((await repository.count(actor.id)) >= maxCredentialsPerAdult)
        return limited()
      const ready = readyToCheck(request, reply)
      if (!ready) return reply
      if (!(await verified(request, reply, provider, apiKey))) return reply
      const id = randomUUID()
      const created = await repository.create(
        {
          id,
          ownerId: actor.id,
          provider,
          label,
          createdAt: new Date(),
          ...ready.seal({ id, ownerId: actor.id, provider }, apiKey),
        },
        maxCredentialsPerAdult,
      )
      // Reached meanwhile by concurrent additions.
      if (!created) return limited()
      return reply.status(201).send(serialize(created))
    },
  )

  const params = z.object({ id: z.uuid() })

  app.put(
    '/provider-credentials/:id',
    {
      bodyLimit: 2048,
      schema: {
        params,
        body: credentialReplacementSchema,
        response: { 200: providerCredentialSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const { id } = request.params
      const { label, apiKey } = request.body
      const current = await repository.findOwned(id, actor.id)
      if (!current) return sendError(reply, 404, 'NOT_FOUND')
      const ready = readyToCheck(request, reply)
      if (!ready) return reply
      const { provider } = current
      if (!(await verified(request, reply, provider, apiKey))) return reply
      const replaced = await repository.replace(id, actor.id, {
        label,
        verifiedAt: new Date(),
        ...ready.seal({ id, ownerId: actor.id, provider }, apiKey),
      })
      // Deleted meanwhile, from another session.
      if (!replaced) return sendError(reply, 404, 'NOT_FOUND')
      accessChanged(actor.id)
      return serialize(replaced)
    },
  )

  app.delete(
    '/provider-credentials/:id',
    {
      schema: {
        params,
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
      // Deleting never waits: no reconfirmation, no keyring key needed.
      const { actor } = authOf(request)
      if (!(await repository.remove(request.params.id, actor.id)))
        return sendError(reply, 404, 'NOT_FOUND')
      accessChanged(actor.id)
      return reply.status(204).send()
    },
  )
}
