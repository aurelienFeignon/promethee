import { resolve } from 'node:path'
import { z } from 'zod'

const environmentSchema = z.object({
  API_HOST: z.enum(['127.0.0.1', '0.0.0.0', '::1']).default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3101),
  AUTH_ORIGINS: z
    .string()
    .default(
      'http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8080,http://localhost:8080',
    )
    .transform((value) => value.split(',').map((origin) => origin.trim()))
    .pipe(
      z
        .array(
          z.string().refine((origin) => {
            const url = URL.parse(origin)
            return (
              url?.origin === origin &&
              (url.protocol === 'https:' ||
                (url.protocol === 'http:' &&
                  ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
            )
          }),
        )
        .min(1),
    ),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  ARTIFACTS_DIR: z.string().min(1).default(resolve('../../data/artifacts')),
  DATABASE_URL: z
    .string()
    .regex(/^file:\/(?:\/\/)?[^/].*$/)
    .default(`file:${resolve('../../data/promethee.db')}`),
})

export const environment = environmentSchema.parse(process.env)
