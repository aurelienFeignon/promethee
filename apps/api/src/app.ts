import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import Fastify from 'fastify'
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import {
  errorSchema,
  infoSchema,
  liveSchema,
  readySchema,
} from '@promethee/contracts'
import { resolveLocale } from '@promethee/i18n/locales'

import { ruleOf } from './modules/access/route-privileges.js'
import { authRoutes } from './modules/auth/routes.js'
import type { AuthOptions } from './modules/auth/routes.js'

interface AppOptions {
  auth?: AuthOptions
  checkDatabase: () => Promise<unknown>
  logLevel?: string
  /** Destination of the logs, standard output by default. */
  logStream?: { write: (line: string) => void }
}

export async function createApp({
  checkDatabase,
  auth,
  logLevel = 'silent',
  logStream,
}: AppOptions) {
  const app = Fastify({
    logger: { level: logLevel, ...(logStream && { stream: logStream }) },
  }).withTypeProvider<ZodTypeProvider>()
  // A route missing from the table « route → code » stops the start
  // (ADR 0003): every route declares its access rule.
  app.addHook('onRoute', ({ method, url }) => {
    for (const verb of [method].flat()) ruleOf(verb, url)
  })
  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)

  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof Error &&
      'statusCode' in error &&
      typeof error.statusCode === 'number' &&
      error.statusCode >= 400 &&
      error.statusCode < 500
    ) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: 'INVALID_REQUEST' } })
    }
    request.log.error({ err: error }, 'Request failed')
    return reply.status(500).send({ error: { code: 'INTERNAL_ERROR' } })
  })
  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND' } }),
  )
  await app.register(swagger, {
    openapi: { info: { title: 'Prométhée API', version: '1.0.0' } },
    transform: jsonSchemaTransform,
  })
  await app.register(swaggerUi, { routePrefix: '/api/docs' })

  app.get('/health/live', { schema: { response: { 200: liveSchema } } }, () =>
    liveSchema.parse({ status: 'ok' }),
  )
  app.get(
    '/health/ready',
    {
      schema: { response: { 200: readySchema, 503: errorSchema } },
    },
    async (request, reply) => {
      try {
        await checkDatabase()
        return reply.status(200).send({ status: 'ready' })
      } catch (error) {
        request.log.warn({ err: error }, 'Database readiness check failed')
        return reply
          .status(503)
          .send({ error: { code: 'DATABASE_UNAVAILABLE' } })
      }
    },
  )
  app.get(
    '/api/v1/info',
    { schema: { response: { 200: infoSchema } } },
    (request, reply) => {
      reply.header(
        'Content-Language',
        resolveLocale(request.headers['accept-language']),
      )
      reply.header('Vary', 'Accept-Language')
      return { name: 'Prométhée', apiVersion: 1 } as const
    },
  )

  if (auth) await app.register(authRoutes, { ...auth, prefix: '/api/v1' })

  return app
}
