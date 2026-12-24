import type { FastifyReply } from 'fastify'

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
