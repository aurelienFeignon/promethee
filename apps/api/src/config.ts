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
  /** Keyring key of the provider keys; empty or unset, no assistant. */
  AI_KEYRING_FILE: z
    .string()
    .optional()
    .transform((value) => value || undefined),
  /** Stand-in verifier of the end-to-end tests, under NODE_ENV=test only. */
  PROMETHEE_TEST_KEY_VERIFIER: z.literal('stub').optional(),
  /** Stand-in model of the end-to-end tests, under NODE_ENV=test only. */
  PROMETHEE_TEST_AGENT_MODEL: z.literal('echo').optional(),
  // The assistant never goes through the Vercel gateway that `ai` embeds
  // (ADR 0006): its credentials stop the start, even empty.
  AI_GATEWAY_API_KEY: z
    .never({ error: 'AI_GATEWAY_API_KEY must not be set (ADR 0006)' })
    .optional(),
  VERCEL_OIDC_TOKEN: z
    .never({ error: 'VERCEL_OIDC_TOKEN must not be set (ADR 0006)' })
    .optional(),
  NODE_ENV: z.string().optional(),
})

export const environment = environmentSchema
  .refine(
    ({ NODE_ENV, PROMETHEE_TEST_KEY_VERIFIER }) =>
      !PROMETHEE_TEST_KEY_VERIFIER || NODE_ENV === 'test',
    {
      error: 'PROMETHEE_TEST_KEY_VERIFIER is accepted under NODE_ENV=test only',
      path: ['PROMETHEE_TEST_KEY_VERIFIER'],
    },
  )
  .refine(
    ({ NODE_ENV, PROMETHEE_TEST_AGENT_MODEL }) =>
      !PROMETHEE_TEST_AGENT_MODEL || NODE_ENV === 'test',
    {
      error: 'PROMETHEE_TEST_AGENT_MODEL is accepted under NODE_ENV=test only',
      path: ['PROMETHEE_TEST_AGENT_MODEL'],
    },
  )
  .parse(process.env)
