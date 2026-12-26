import type { ApiErrorCode } from '@promethee/contracts'

/**
 * A refusal of a service, apart from Fastify, as the route answers it:
 * the conversations and turns (T3, T5), the plans (T6), the parent code
 * and the print slip (T8).
 */
export interface Refusal {
  refused: true
  status: 400 | 403 | 404 | 409 | 429
  /** Seconds before another attempt, for a 429 of the parent code. */
  retryAfter?: number
  code: ApiErrorCode
  params?: Record<string, string | number>
}

export const refuse = (
  status: Refusal['status'],
  code: ApiErrorCode,
  params?: Refusal['params'],
): Refusal => ({ refused: true, status, code, ...(params && { params }) })

export const isRefusal = (value: unknown): value is Refusal =>
  typeof value === 'object' && value !== null && 'refused' in value
