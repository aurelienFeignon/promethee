import { z } from 'zod'
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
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
import { notifier } from '../events/bus.js'
import type { EventBus } from '../events/bus.js'
import { serializeItem } from '../inventory/serialize.js'
import { conflict, missed, notFound } from '../replies.js'

interface Options {
  repository: MaterialsRepository
  getProfile: (request: FastifyRequest) => Promise<Profile | null>
  events: EventBus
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

const serializeBill = (lines: LineRecord[]): BillOfMaterials => ({
  entries: lines.map(serializeLine),
})

/** The note of a consumption adjustment, in the language of its author. */
const consumptionNote = (request: FastifyRequest) => {
  const locale = resolveLocale(request.headers['accept-language'])
  return ({ title }: { title: string }) =>
    locale === 'en' ? `Project: ${title}` : `Projet : ${title}`
}

const params = z.object({ id: z.uuid() })
const lineParams = params.extend({ materialId: z.uuid() })
/**
 * Bill of materials of a project, read against the shared inventory. Every
 * signed-in profile reads and writes it; writes carry the version the
 * client knows and never overwrite a newer state (409 with that state).
 * Each accepted write publishes a notice naming the project.
 */
export const materialsRoutes: FastifyPluginAsync<Options> = async (
  instance,
  { repository, getProfile, events },
) => {
  const app = instance.withTypeProvider<ZodTypeProvider>()
  const profileOf = requireProfile(app, getProfile)
  const notify = notifier(events, profileOf)
  const changed = (request: FastifyRequest, projectId: string) =>
    notify(request, { type: 'project.materials.changed', projectId })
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
      if (result.reason) return missed(reply, result, serializeLine)
      changed(request, request.params.id)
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
      if ('material' in result) {
        changed(request, id)
        return reply.status(200).send(serializeLine(result.material))
      }
      return missed(reply, result, serializeLine)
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
      if ('deleted' in result) {
        changed(request, id)
        return reply.status(204).send()
      }
      return missed(reply, result, serializeLine)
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
          return conflict(reply, result.current, serializeBill)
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
      notify(request, {
        type: 'project.materials.consumed',
        projectId: request.params.id,
      })
      return reply.status(201).send(serializeBill(result.materials))
    },
  )
}
