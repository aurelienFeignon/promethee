import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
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
import type { Profile } from '@promethee/contracts'
import type { InventoryRepository } from '@promethee/database'
import { requireProfile } from '../auth/require-profile.js'
import { notifier } from '../events/bus.js'
import type { EventBus } from '../events/bus.js'
import { conflict, missed, notFound } from '../replies.js'
import { serializeItem } from './serialize.js'

interface Options {
  repository: InventoryRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
  events: EventBus
}

type AdjustmentRecord = Awaited<
  ReturnType<InventoryRepository['history']>
>[number]

function serializeAdjustment({ createdAt, ...adjustment }: AdjustmentRecord) {
  return { ...adjustment, createdAt: createdAt.toISOString() }
}

const params = z.object({ id: z.uuid() })
/**
 * Shared stock of the household workshop: every signed-in profile reads and
 * writes it. Writes carry the version the client knows and never overwrite
 * a newer state (409 with that state). Each accepted write publishes an
 * `inventory.changed` notice.
 */
export const inventoryRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile, events },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)
  const notify = notifier(events, profileOf)
  const changed = (request: FastifyRequest, itemId: string) =>
    notify(request, { type: 'inventory.changed', itemId })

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

  app.get(
    '/inventory/:id',
    {
      schema: {
        params,
        response: {
          200: inventoryItemSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const item = await repository.get(request.params.id)
      if (!item) return notFound(reply)
      return reply.status(200).send(serializeItem(item))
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
      changed(request, item.id)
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
      if ('item' in result) {
        changed(request, result.item.id)
        return reply.status(200).send(serializeItem(result.item))
      }
      return missed(reply, result, serializeItem)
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
          // A newer version, or an item still listed by a bill of materials.
          409: z.union([inventoryConflictSchema, errorSchema]),
        },
      },
    },
    async (request, reply) => {
      const result = await repository.remove(
        request.params.id,
        request.query.version,
      )
      if ('deleted' in result) {
        changed(request, request.params.id)
        return reply.status(204).send()
      }
      if (result.reason === 'IN_USE')
        return reply.status(409).send({
          error: { code: 'ITEM_IN_USE', params: { count: result.projects } },
        })
      return missed(reply, result, serializeItem)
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
      if ('item' in result) {
        changed(request, result.item.id)
        return reply.status(201).send({
          item: serializeItem(result.item),
          adjustment: serializeAdjustment(result.adjustment),
        })
      }
      switch (result.reason) {
        case 'NOT_FOUND':
          return notFound(reply)
        case 'CONFLICT':
          return conflict(reply, result.current, serializeItem)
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
