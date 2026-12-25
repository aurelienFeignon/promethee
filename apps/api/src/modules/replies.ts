import type { FastifyReply } from 'fastify'
import { errorSchema } from '@promethee/contracts'
import type { ApiErrorCode } from '@promethee/contracts'

/** 404 of a resource that does not exist (or no longer does). */
export const notFound = (reply: FastifyReply) =>
  reply.status(404).send({ error: { code: 'NOT_FOUND' } })

/** 409 with the newer state: the client shows it, then writes again. */
export const conflict = <R>(
  reply: FastifyReply,
  current: R,
  serialize: (record: R) => unknown,
) =>
  reply
    .status(409)
    .send({ error: { code: 'CONFLICT' }, current: serialize(current) })

/** A versioned write that matched nothing: the resource changed or is gone. */
export const missed = <R>(
  reply: FastifyReply,
  result: { reason: 'CONFLICT'; current: R } | { reason: 'NOT_FOUND' },
  serialize: (record: R) => unknown,
) =>
  result.reason === 'CONFLICT'
    ? conflict(reply, result.current, serialize)
    : notFound(reply)

/** A refusal in the error format of the API, with its parameters. */
export const sendError = (
  reply: FastifyReply,
  status: number,
  code: ApiErrorCode,
  params?: Record<string, string | number>,
) => reply.status(status).send({ error: { code, ...(params && { params }) } })

/** The error replies a route may answer, for its response schema. */
export const errorResponses = {
  400: errorSchema,
  401: errorSchema,
  403: errorSchema,
  404: errorSchema,
  409: errorSchema,
  429: errorSchema,
  503: errorSchema,
}
