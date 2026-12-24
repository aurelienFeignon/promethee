import { copyFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { PrismaClient } from '../generated/prisma/client.js'
import { createDatabase } from './index'

let folder: string
let database: Awaited<ReturnType<typeof createDatabase>>
let raw: PrismaClient

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-inventory-'))
  const filename = join(folder, 'test.db')
  // Template migrated once by vitest.global-setup.ts.
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  database = await createDatabase(pathToFileURL(filename).href)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  await raw.$executeRawUnsafe('PRAGMA foreign_keys = ON')
})

afterAll(async () => {
  await database?.close()
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

const item = {
  name: 'Vis M3',
  category: 'HARDWARE',
  unit: 'PIECE',
  quantity: 40,
  lowStockThreshold: 10,
  location: null,
  note: null,
} as const

it('keeps the journal of a deleted profile and drops it with its item', async () => {
  const author = await database.auth.createAccount({
    email: 'author@example.com',
    displayName: 'Author',
    role: 'LEARNER',
    passwordHash: 'unused',
  })
  const created = await database.inventory.create(author.id, item)
  await database.inventory.adjust(created.id, author.id, {
    version: 1,
    delta: -4,
    reason: 'USE',
    note: 'Châssis',
  })

  await raw.user.delete({ where: { id: author.id } })
  expect(
    (await database.inventory.history(created.id, 0, 10)).map(
      ({ author, delta }) => [author, delta],
    ),
  ).toEqual([
    [null, -4],
    [null, 40],
  ])
  expect(await database.inventory.get(created.id)).toMatchObject({
    quantity: 36,
  })

  await database.inventory.remove(created.id)
  expect(
    await raw.inventoryAdjustment.count({ where: { itemId: created.id } }),
  ).toBe(0)
})

it('refuses a negative stock or an empty adjustment at the database level', async () => {
  const created = await database.inventory.create(
    (
      await database.auth.createAccount({
        email: 'checks@example.com',
        displayName: 'Checks',
        role: 'ADMIN',
        passwordHash: 'unused',
      })
    ).id,
    item,
  )
  await expect(
    raw.inventoryItem.update({
      where: { id: created.id },
      data: { quantity: -1 },
    }),
  ).rejects.toThrow()
  await expect(
    raw.inventoryAdjustment.create({
      data: {
        itemId: created.id,
        itemVersion: 2,
        delta: 0,
        quantityAfter: 40,
        reason: 'CORRECTION',
      },
    }),
  ).rejects.toThrow()
  // Two adjustments cannot claim the same version of an item.
  await expect(
    raw.inventoryAdjustment.create({
      data: {
        itemId: created.id,
        itemVersion: 1,
        delta: 1,
        quantityAfter: 41,
        reason: 'CORRECTION',
      },
    }),
  ).rejects.toThrow()
})
