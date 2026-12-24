import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { PrismaClient } from '../generated/prisma/client.js'
import { serializeWrites } from './serialize-writes'

let folder: string
let raw: PrismaClient
let client: PrismaClient

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-queue-'))
  const filename = join(folder, 'test.db')
  // Template migrated once by vitest.global-setup.ts.
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  client = serializeWrites(raw)
})

afterAll(async () => {
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

const installations = () => client.installation.count()

/** Opens a transaction that waits for `release`, then rolls back. */
async function holdTransaction() {
  let release = () => {}
  let opened = () => {}
  const ready = new Promise<void>((resolve) => (opened = resolve))
  const done = client
    .$transaction(async (transaction) => {
      // Writes inside the transaction use its own client: no deadlock.
      await transaction.installation.create({ data: {} })
      opened()
      await new Promise<void>((resolve) => (release = resolve))
      throw new Error('rolled back')
    })
    .catch((error: unknown) => error)
  await ready
  return { release: () => release(), done }
}

it('runs a write after an open transaction instead of inside it', async () => {
  const before = await installations()
  const held = await holdTransaction()
  // `then` starts the query, as an `await` would.
  const write = client.installation.create({ data: {} }).then((row) => row)
  await new Promise((resolve) => setTimeout(resolve, 50))
  held.release()
  expect(await held.done).toEqual(new Error('rolled back'))
  // The rollback undid the transaction's write only.
  await expect(write).resolves.toMatchObject({ id: expect.any(String) })
  expect(await installations()).toBe(before + 1)
})

it('runs reads at once and waits only for writes', async () => {
  const held = await holdTransaction()
  await expect(installations()).resolves.toEqual(expect.any(Number))
  held.release()
  await held.done
})

it('keeps the queue going after a failed write', async () => {
  await expect(
    client.installation.update({ where: { id: 'missing' }, data: {} }),
  ).rejects.toThrow()
  const failed = client.installation
    .delete({ where: { id: 'missing' } })
    .catch(() => 'caught')
  expect(await failed).toBe('caught')
  let settled = false
  await client.installation.create({ data: {} }).finally(() => (settled = true))
  expect(settled).toBe(true)
})

it('runs batch transactions with queued writes', async () => {
  const before = await installations()
  const [first, count] = await client.$transaction([
    client.installation.create({ data: {} }),
    raw.installation.count(),
  ])
  expect(first).toMatchObject({ id: expect.any(String) })
  expect(count).toBe(before + 1)
  // A write only runs once awaited, like a Prisma query.
  const pending = client.installation.create({ data: {} })
  expect(await installations()).toBe(before + 1)
  await pending
  expect(await installations()).toBe(before + 2)
})

it('leaves the other members of the client untouched', () => {
  expect(client.installation.fields).toBe(raw.installation.fields)
  expect(client.installation).toBe(client.installation)
  expect(typeof client.$disconnect).toBe('function')
})
