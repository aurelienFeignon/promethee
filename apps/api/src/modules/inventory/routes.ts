import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  adjustmentPageSize,
  errorSchema,
  inventoryAdjustmentInputSchema,
  inventoryAdjustmentResultSchema,
  inventoryAdjustmentsSchema,
  inventoryConflictSchema,
  inventoryDeleteQuerySchema,
  inventoryItemInputSchema,
  inventoryItemSchema,
  inventoryItemsSchema,
  inventoryItemUpdateSchema,
  inventoryListQuerySchema,
  inventoryPageSize,
  pageQuerySchema,
} from '@promethee/contracts'
import type { InventoryItem, Profile } from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'
import { requireProfile } from '../auth/require-profile.js'

interface Options {
  repository: InventoryRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
}

type ItemRecord = NonNullable<Awaited<ReturnType<InventoryRepository['get']>>>
type AdjustmentRecord = Awaited<
  ReturnType<InventoryRepository['history']>
>[number]

function serializeItem({
  createdAt,
  updatedAt,
  ...item
}: ItemRecord): InventoryItem {
  return {
    ...item,
    lowStock:
      item.lowStockThreshold !== null &&
      item.quantity <= item.lowStockThreshold,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  }
}

function serializeAdjustment({ createdAt, ...adjustment }: AdjustmentRecord) {
  return { ...adjustment, createdAt: createdAt.toISOString() }
}

const params = z.object({ id: z.uuid() })
const notFound = (reply: FastifyReply) =>
  reply.status(404).send({ error: { code: 'NOT_FOUND' } })
/** 409 with the newer state: the client shows it, then writes again. */
const conflict = (reply: FastifyReply, current: ItemRecord) =>
  reply
    .status(409)
    .send({ error: { code: 'CONFLICT' }, current: serializeItem(current) })
/** A versioned write that matched nothing: the item changed or is gone. */
const missed = (
  reply: FastifyReply,
  result: { reason: 'CONFLICT'; current: ItemRecord } | { reason: 'NOT_FOUND' },
) =>
  result.reason === 'CONFLICT'
    ? conflict(reply, result.current)
    : notFound(reply)

/**
 * Shared stock of the household workshop: every signed-in profile reads and
 * writes it. Writes carry the version the client knows and never overwrite
 * a newer state (409 with that state).
 */
export const inventoryRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)

  app.get(
    '/inventory',
    {
      schema: {
        querystring: inventoryListQuerySchema,
        response: {
          200: inventoryItemsSchema,
          400: errorSchema,
          401: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { page, ...filters } = request.query
      const records = await repository.list(
        filters,
        (page - 1) * inventoryPageSize,
        inventoryPageSize + 1,
      )
      return reply.status(200).send({
        entries: records.slice(0, inventoryPageSize).map(serializeItem),
        hasMore: records.length > inventoryPageSize,
      })
    },
  )

  app.post(
    '/inventory',
    {
      bodyLimit: 8192,
      schema: {
        body: inventoryItemInputSchema,
        response: {
          201: inventoryItemSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const item = await repository.create(profileOf(request).id, request.body)
      return reply.status(201).send(serializeItem(item))
    },
  )

  app.patch(
    '/inventory/:id',
    {
      bodyLimit: 8192,
      schema: {
        params,
        body: inventoryItemUpdateSchema,
        response: {
          200: inventoryItemSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: inventoryConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await repository.update(request.params.id, request.body)
      if ('item' in result)
        return reply.status(200).send(serializeItem(result.item))
      return missed(reply, result)
    },
  )

  app.delete(
    '/inventory/:id',
    {
      schema: {
        params,
        querystring: inventoryDeleteQuerySchema,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: inventoryConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await repository.remove(
        request.params.id,
        request.query.version,
      )
      if ('deleted' in result) return reply.status(204).send()
      return missed(reply, result)
    },
  )

  app.post(
    '/inventory/:id/adjustments',
    {
      bodyLimit: 4096,
      schema: {
        params,
        body: inventoryAdjustmentInputSchema,
        response: {
          201: inventoryAdjustmentResultSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: inventoryConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await repository.adjust(
        request.params.id,
        profileOf(request).id,
        request.body,
      )
      switch (result.reason) {
        case 'NOT_FOUND':
          return notFound(reply)
        case 'CONFLICT':
          return conflict(reply, result.current)
        case 'INSUFFICIENT_STOCK':
          return reply.status(400).send({
            error: {
              code: 'INSUFFICIENT_STOCK',
              params: { quantity: result.current.quantity },
            },
          })
        case 'TOO_LARGE':
          return reply.status(400).send({ error: { code: 'INVALID_REQUEST' } })
      }
      return reply.status(201).send({
        item: serializeItem(result.item),
        adjustment: serializeAdjustment(result.adjustment),
      })
    },
  )

  app.get(
    '/inventory/:id/adjustments',
    {
      schema: {
        params,
        querystring: z.object({ page: pageQuerySchema }),
        response: {
          200: inventoryAdjustmentsSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params
      const records = await repository.history(
        id,
        (request.query.page - 1) * adjustmentPageSize,
        adjustmentPageSize + 1,
      )
      // An empty page is an empty history only if the item exists.
      if (records.length === 0 && !(await repository.get(id)))
        return notFound(reply)
      return reply.status(200).send({
        entries: records.slice(0, adjustmentPageSize).map(serializeAdjustment),
        hasMore: records.length > adjustmentPageSize,
      })
    },
  )
}
