import { z } from 'zod'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  billOfMaterialsConflictSchema,
  billOfMaterialsSchema,
  consumptionInputSchema,
  consumptionRefusalSchema,
  errorSchema,
  maxProjectMaterials,
  projectMaterialConflictSchema,
  projectMaterialDeleteQuerySchema,
  projectMaterialInputSchema,
  projectMaterialSchema,
  projectMaterialUpdateSchema,
} from '@promethee/contracts'
import type {
  BillOfMaterials,
  MaterialStatus,
  Profile,
  ProjectMaterial,
} from '@promethee/contracts'
import type { MaterialsRepository } from '@promethee/database'
import { resolveLocale } from '@promethee/i18n/locales'
import { requireProfile } from '../auth/require-profile.js'
import { serializeItem } from '../inventory/serialize.js'

interface Options {
  repository: MaterialsRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
}

type LineRecord = NonNullable<
  Awaited<ReturnType<MaterialsRepository['list']>>
>[number]

/** The status of a line against the current stock of its item. */
export function materialStatus(
  stock: number,
  threshold: number | null,
  planned: number,
): { status: MaterialStatus; shortage: number } {
  if (stock < planned) return { status: 'short', shortage: planned - stock }
  if (threshold !== null && stock - planned <= threshold)
    return { status: 'low', shortage: 0 }
  return { status: 'ok', shortage: 0 }
}

function serializeLine({ item, ...line }: LineRecord): ProjectMaterial {
  return {
    ...line,
    item: serializeItem(item),
    ...materialStatus(item.quantity, item.lowStockThreshold, line.quantity),
  }
}

function serializeBill(lines: LineRecord[]): BillOfMaterials {
  const entries = lines.map(serializeLine)
  return {
    entries,
    shortLines: entries.filter(({ status }) => status === 'short').length,
  }
}

/** The note of a consumption adjustment, in the language of its author. */
const consumptionNote = (request: FastifyRequest) => {
  const locale = resolveLocale(request.headers['accept-language'])
  return ({ title }: { title: string }) =>
    locale === 'en' ? `Project: ${title}` : `Projet : ${title}`
}

const params = z.object({ id: z.uuid() })
const lineParams = params.extend({ materialId: z.uuid() })
const notFound = (reply: FastifyReply) =>
  reply.status(404).send({ error: { code: 'NOT_FOUND' } })
/** A versioned write that matched nothing: the line changed or is gone. */
const missed = (
  reply: FastifyReply,
  result: { reason: 'CONFLICT'; current: LineRecord } | { reason: 'NOT_FOUND' },
) =>
  result.reason === 'CONFLICT'
    ? reply
        .status(409)
        .send({
          error: { code: 'CONFLICT' },
          current: serializeLine(result.current),
        })
    : notFound(reply)

/**
 * Bill of materials of a project, read against the shared inventory. Every
 * signed-in profile reads and writes it; writes carry the version the
 * client knows and never overwrite a newer state (409 with that state).
 */
export const materialsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)
  const url = '/projects/:id/materials'

  app.get(
    url,
    {
      schema: {
        params,
        response: {
          200: billOfMaterialsSchema,
          400: errorSchema,
          401: errorSchema,
          404: errorSchema,
        },
      },
    },
    async (request, reply) => {
      const lines = await repository.list(request.params.id)
      if (!lines) return notFound(reply)
      return reply.status(200).send(serializeBill(lines))
    },
  )

  app.post(
    url,
    {
      bodyLimit: 4096,
      schema: {
        params,
        body: projectMaterialInputSchema,
        response: {
          201: projectMaterialSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          // The item is already listed (`current`), or the bill is full.
          409: z.union([projectMaterialConflictSchema, errorSchema]),
        },
      },
    },
    async (request, reply) => {
      const result = await repository.add(request.params.id, request.body)
      if (result.reason === 'LIMIT')
        return reply.status(409).send({
          error: {
            code: 'MATERIAL_LIMIT',
            params: { limit: maxProjectMaterials },
          },
        })
      if (result.reason) return missed(reply, result)
      return reply.status(201).send(serializeLine(result.material))
    },
  )

  app.patch(
    url + '/:materialId',
    {
      bodyLimit: 4096,
      schema: {
        params: lineParams,
        body: projectMaterialUpdateSchema,
        response: {
          200: projectMaterialSchema,
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: projectMaterialConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, materialId } = request.params
      const result = await repository.update(id, materialId, request.body)
      if ('material' in result)
        return reply.status(200).send(serializeLine(result.material))
      return missed(reply, result)
    },
  )

  app.delete(
    url + '/:materialId',
    {
      schema: {
        params: lineParams,
        querystring: projectMaterialDeleteQuerySchema,
        response: {
          204: z.undefined(),
          400: errorSchema,
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: projectMaterialConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const { id, materialId } = request.params
      const result = await repository.remove(
        id,
        materialId,
        request.query.version,
      )
      if ('deleted' in result) return reply.status(204).send()
      return missed(reply, result)
    },
  )

  app.post(
    url + '/consumption',
    {
      bodyLimit: 16384,
      schema: {
        params,
        body: consumptionInputSchema,
        response: {
          201: billOfMaterialsSchema,
          400: z.union([consumptionRefusalSchema, errorSchema]),
          401: errorSchema,
          403: errorSchema,
          404: errorSchema,
          409: billOfMaterialsConflictSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await repository.consume(
        request.params.id,
        profileOf(request).id,
        request.body,
        consumptionNote(request),
      )
      switch (result.reason) {
        case 'NOT_FOUND':
          return notFound(reply)
        case 'CONFLICT':
          return reply.status(409).send({
            error: { code: 'CONFLICT' },
            current: serializeBill(result.current),
          })
        case 'INSUFFICIENT_STOCK':
          return reply.status(400).send({
            error: {
              code: 'INSUFFICIENT_STOCK',
              params: { count: result.shortages.length },
            },
            shortages: result.shortages.map(({ id, item, quantity }) => ({
              materialId: id,
              itemId: item.id,
              name: item.name,
              unit: item.unit,
              required: quantity,
              available: item.quantity,
              shortage: quantity - item.quantity,
            })),
          })
      }
      return reply.status(201).send(serializeBill(result.materials))
    },
  )
}
