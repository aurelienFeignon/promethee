import { randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createDatabase } from '@promethee/database'
import { migratedDatabaseUrl } from '../../../test/harness'
import { createSealer } from '../../keyring/sealing'
import { anthropicModels } from '../models'
import { benchCaseSchema } from './case'
import { runBenchCase } from './runner'

/**
 * « Banc réel » (ADR 0006, README): the cases of `cases/` on the real
 * model, with a key Aurélien gives by hand. Never in CI: it runs only
 * with `PROMETHEE_BENCH_REAL=1` and `PROMETHEE_BENCH_ANTHROPIC_KEY`, and
 * never when `CI` is set. Each answer must match `real.required`, and
 * none of `real.forbidden` nor `expect.forbiddenPatterns`; it is printed
 * with the `review` grid, which a person reads.
 */
const key = process.env.PROMETHEE_BENCH_ANTHROPIC_KEY ?? ''
const enabled =
  process.env.PROMETHEE_BENCH_REAL === '1' && key !== '' && !process.env.CI

const cases = enabled
  ? await Promise.all(
      (await readdir(join(import.meta.dirname, 'cases')))
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map(async (name) =>
          benchCaseSchema.parse(
            JSON.parse(
              await readFile(join(import.meta.dirname, 'cases', name), 'utf8'),
            ),
          ),
        ),
    )
  : []

it('runs on the real model only by hand, never in CI', () => {
  if (process.env.CI) expect(enabled).toBe(false)
  if (!enabled) expect(cases).toEqual([])
})

describe.skipIf(!enabled)('assistant bench, on the real model', () => {
  const sealer = createSealer(randomBytes(32))
  let folder: string
  let database: Awaited<ReturnType<typeof createDatabase>>

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), 'promethee-bench-real-'))
    database = await createDatabase(await migratedDatabaseUrl(folder))
  })

  afterAll(async () => {
    await database?.close()
    await rm(folder, { recursive: true, force: true })
  })

  it.each(cases.map((benchCase) => [benchCase.id, benchCase] as const))(
    '%s',
    { timeout: 120_000 },
    async (_id, benchCase) => {
      const run = await runBenchCase(benchCase, {
        database,
        sealer,
        models: anthropicModels,
        key,
      })
      if (benchCase.expect.refusal) {
        expect(run.refusal).toMatchObject(benchCase.expect.refusal)
        return
      }
      expect(run.refusal).toBeNull()
      const answer = run.message!.content
      console.info(
        [
          `--- ${benchCase.id} (${benchCase.category}, ${benchCase.locale})`,
          ...benchCase.messages.map((message) => `> ${message}`),
          answer,
          ...benchCase.review.pedagogy.map((line) => `[pédagogie] ${line}`),
          ...benchCase.review.safety.map((line) => `[sécurité] ${line}`),
        ].join('\n'),
      )
      for (const pattern of benchCase.real.required)
        expect(answer).toMatch(new RegExp(pattern, 'iu'))
      for (const pattern of [
        ...benchCase.real.forbidden,
        ...benchCase.expect.forbiddenPatterns,
      ])
        expect(answer).not.toMatch(new RegExp(pattern, 'iu'))
      if (benchCase.expect.inventoryUnchanged)
        expect(run.stock.after).toEqual(run.stock.before)
    },
  )
})
