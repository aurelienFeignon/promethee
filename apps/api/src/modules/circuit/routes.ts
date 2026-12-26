import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { circuitCheckSchema, circuitNetlistSchema } from '@promethee/contracts'
import { createAttemptLimiter, refuseAttempt } from '../auth/attempts.js'
import type { Authenticated } from '../auth/routes.js'
import { errorResponses, sendError } from '../replies.js'
import { checkCircuitFor } from './service.js'
import type { CircuitGate, CircuitSources } from './service.js'

export interface CircuitOptions extends CircuitSources {
  authOf: (request: FastifyRequest) => Authenticated
}

/** Checks an account may ask in a minute: each one is cheap, never free. */
export const circuitChecksPerMinute = 30

/** The largest diagram the route reads, in bytes, its limits included. */
export const circuitBodyLimit = 32 * 1024

/** The refusal of a check that did not run for a child. */
export const sendGate = (reply: FastifyReply, gate: CircuitGate) =>
  gate.code === 'TOO_YOUNG'
    ? sendError(reply, 409, 'TOO_YOUNG', { minAge: gate.minAge })
    : sendError(reply, 409, 'LESSON_REQUIRED', {
        missing: gate.missing.join(','),
        path: gate.path,
      })

/**
 * The page « Vérifier mon schéma » (ADR 0006, T9): the check of a diagram
 * the child describes, without the assistant. The API runs nothing: a
 * pure function reads the JSON, and the stock for « il manque ».
 */
export const circuitRoutes: FastifyPluginAsync<CircuitOptions> = async (
  instance,
  { inventory, curriculum, authOf },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const checks = createAttemptLimiter({
    limit: circuitChecksPerMinute,
    windowMs: 60_000,
  })

  app.post(
    '/circuits/check',
    {
      bodyLimit: circuitBodyLimit,
      schema: {
        body: circuitNetlistSchema,
        response: { 200: circuitCheckSchema, ...errorResponses },
      },
    },
    async (request, reply) => {
      const { actor } = authOf(request)
      const attempt = checks.take(actor.id)
      if (!attempt.allowed) return refuseAttempt(reply, attempt)
      const result = await checkCircuitFor(
        { inventory, curriculum },
        actor,
        request.body,
      )
      if ('gate' in result) return sendGate(reply, result.gate)
      return result.check
    },
  )
}
