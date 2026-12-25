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
let authorId: string

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), 'promethee-materials-'))
  const filename = join(folder, 'test.db')
  // Template migrated once by vitest.global-setup.ts.
  await copyFile(process.env.PROMETHEE_TEST_DATABASE!, filename)
  database = await createDatabase(pathToFileURL(filename).href)
  raw = new PrismaClient({
    adapter: new PrismaBetterSqlite3({ url: filename }),
  })
  await raw.$executeRawUnsafe('PRAGMA foreign_keys = ON')
  authorId = (
    await database.auth.createAccount({
      email: 'materials@example.com',
      displayName: 'Materials',
      role: 'PARENT',
      passwordHash: 'unused',
    })
  ).id
})

afterAll(async () => {
  await database?.close()
  await raw?.$disconnect()
  await rm(folder, { recursive: true, force: true })
})

async function line() {
  const project = await database.projects.create(authorId, {
    title: 'Robot',
    description: '',
  })
  const item = await database.inventory.create(authorId, {
    name: 'Servo',
    category: 'ELECTRONICS',
    unit: 'PIECE',
    quantity: 4,
    lowStockThreshold: null,
    location: null,
    note: null,
  })
  const added = await database.materials.add(project.id, {
    itemId: item.id,
    quantity: 2,
    note: null,
  })
  if (!('material' in added) || !added.material) throw new Error('not added')
  return { project, item, material: added.material }
}

it('deletes the lines with their project and keeps the item', async () => {
  const { project, item, material } = await line()
  await raw.project.delete({ where: { id: project.id } })
  expect(
    await raw.projectMaterial.findUnique({ where: { id: material.id } }),
  ).toBeNull()
  expect(await database.inventory.get(item.id)).toMatchObject({ quantity: 4 })
  // Without a bill, the item can be deleted again.
  expect(await database.inventory.remove(item.id, 1)).toEqual({
    deleted: true,
  })
})

it('restricts the deletion of a listed item and repeats the rules in SQLite', async () => {
  const { project, item, material } = await line()
  // Whatever the write path, the item stays while a bill lists it.
  await expect(
    raw.inventoryItem.delete({ where: { id: item.id } }),
  ).rejects.toThrow()
  expect(await database.inventory.remove(item.id, 1)).toEqual({
    reason: 'IN_USE',
    projects: 1,
  })
  expect(await database.inventory.get(item.id)).not.toBeNull()
  // A planned quantity is above zero.
  await expect(
    raw.projectMaterial.update({
      where: { id: material.id },
      data: { quantity: 0 },
    }),
  ).rejects.toThrow()
  // One line per item and project.
  await expect(
    raw.projectMaterial.create({
      data: { projectId: project.id, itemId: item.id, quantity: 1 },
    }),
  ).rejects.toThrow()
})

it('rolls a consumption back as a whole when a write fails midway', async () => {
  const { project, item, material } = await line()
  const second = await database.inventory.create(authorId, {
    name: 'Roue',
    category: 'HARDWARE',
    unit: 'PIECE',
    quantity: 2,
    lowStockThreshold: null,
    location: null,
    note: null,
  })
  const added = await database.materials.add(project.id, {
    itemId: second.id,
    quantity: 1,
    note: null,
  })
  if (!added.material) throw new Error('not added')
  // An unknown author breaks the journal's foreign key once the first
  // stock has been written: the transaction undoes that write.
  await expect(
    database.materials.consume(
      project.id,
      'missing-author',
      {
        materials: [
          { id: material.id, version: 1, itemVersion: 1 },
          { id: added.material.id, version: 1, itemVersion: 1 },
        ],
      },
      ({ title }) => `Projet : ${title}`,
    ),
  ).rejects.toThrow()
  expect(await database.inventory.get(item.id)).toMatchObject({
    quantity: 4,
    version: 1,
  })
  expect(await database.inventory.history(item.id, 0, 10)).toHaveLength(1)
})
