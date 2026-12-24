import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { maxProjectMaterials } from '@promethee/contracts'
import type { RealtimeEvent } from '@promethee/contracts'
import { createHarness, origin } from '../../test/harness'
import { createEventBus } from '../events/bus'
import { materialStatus } from './routes'

type Harness = Awaited<ReturnType<typeof createHarness>>
const unknownId = 'e34ef71b-69df-449b-bdd3-b3e21d199d03'
const servo = {
  name: 'Servo SG90',
  category: 'ELECTRONICS',
  unit: 'PIECE',
  quantity: 3,
  lowStockThreshold: 1,
  location: null,
  note: null,
} as const
const filament = {
  name: 'PLA blanc',
  category: 'FILAMENT',
  unit: 'GRAM',
  quantity: 500,
  lowStockThreshold: 200,
  location: null,
  note: null,
} as const

let harness: Harness
let learner: { id: string; cookie: string }
let admin: { id: string; cookie: string }
/** Committed consumptions and published notices, in their order. */
const journal: (RealtimeEvent | 'consumed')[] = []

beforeAll(async () => {
  const events = createEventBus()
  events.subscribe((event) => journal.push(event))
  harness = await createHarness((database) => ({
    inventory: database.inventory,
    materials: {
      ...database.materials,
      consume: async (...args) => {
        const result = await database.materials.consume(...args)
        if (!result.reason) journal.push('consumed')
        return result
      },
    },
    events,
  }))
  learner = await harness.signIn('LEARNER')
  admin = await harness.signIn('ADMIN')
})

afterAll(() => harness.close())

const send = (
  method: 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
  {
    cookie = learner.cookie,
    from = origin,
    language,
  }: { cookie?: string; from?: string; language?: string } = {},
) =>
  harness.app.inject({
    method,
    url,
    headers: {
      cookie,
      origin: from,
      ...(language ? { 'accept-language': language } : {}),
    },
    payload,
  })
const get = (url: string, cookie = admin.cookie) =>
  harness.app.inject({ url, headers: { cookie } })

async function project(title = 'Robot') {
  return harness.database.projects.create(learner.id, {
    title,
    description: '',
  })
}
const item = (input: object = servo) =>
  harness.database.inventory.create(admin.id, { ...servo, ...input })
const bill = (projectId: string) => `/api/v1/projects/${projectId}/materials`
const add = (projectId: string, itemId: string, quantity: number) =>
  send('POST', bill(projectId), { itemId, quantity, note: null })

describe('material status', () => {
  it('tells a shortage, a low stock after use and a covered line', () => {
    expect(materialStatus(3, 1, 5)).toEqual({ status: 'short', shortage: 2 })
    expect(materialStatus(3, 1, 2)).toEqual({ status: 'low', shortage: 0 })
    expect(materialStatus(3, 1, 1)).toEqual({ status: 'ok', shortage: 0 })
    // Without a threshold, using the whole stock is not a low stock.
    expect(materialStatus(3, null, 3)).toEqual({ status: 'ok', shortage: 0 })
  })
})

describe('bill of materials access', () => {
  it('requires a session and checks the origin of every write', async () => {
    const { id } = await project()
    const used = await item()
    const line = (await add(id, used.id, 1)).json()
    const url = `${bill(id)}/${line.id}`
    expect((await harness.app.inject(bill(id))).json()).toEqual({
      error: { code: 'UNAUTHENTICATED' },
    })
    expect(
      (
        await harness.app.inject({
          method: 'POST',
          url: bill(id) + '/consumption',
          headers: { origin },
          payload: {
            materials: [{ id: line.id, version: 1, itemVersion: 1 }],
          },
        })
      ).statusCode,
    ).toBe(401)
    const elsewhere = { from: 'https://elsewhere.example' }
    const writes = await Promise.all([
      send('POST', bill(id), { itemId: used.id, quantity: 1 }, elsewhere),
      send('PATCH', url, { version: 1, quantity: 2, note: null }, elsewhere),
      send('DELETE', url + '?version=1', undefined, elsewhere),
      send(
        'POST',
        bill(id) + '/consumption',
        { materials: [{ id: line.id, version: 1, itemVersion: 1 }] },
        elsewhere,
      ),
    ])
    expect(writes.map(({ statusCode }) => statusCode)).toEqual([
      403, 403, 403, 403,
    ])
    // Nothing changed: the line and the stock stay as they were.
    expect((await get(bill(id))).json().entries).toEqual([line])
    expect(await harness.database.inventory.get(used.id)).toMatchObject({
      quantity: 3,
      version: 1,
    })
  })
})

describe('bill of materials lines', () => {
  it('lists each line with the current stock and its status', async () => {
    const { id } = await project()
    expect((await get(bill(id))).json()).toEqual({ entries: [] })
    const servos = await item()
    const pla = await item(filament)
    const created = await send('POST', bill(id), {
      itemId: servos.id,
      quantity: 5,
      note: '  Bras et pince  ',
    })
    expect(created.statusCode).toBe(201)
    expect(created.json()).toEqual({
      id: expect.any(String),
      item: expect.objectContaining({
        id: servos.id,
        name: 'Servo SG90',
        quantity: 3,
        version: 1,
      }),
      quantity: 5,
      note: 'Bras et pince',
      version: 1,
      status: 'short',
      shortage: 2,
    })
    expect((await add(id, pla.id, 300)).json()).toMatchObject({
      status: 'low',
      shortage: 0,
    })
    // Another profile reads the same bill, in the order of the additions.
    const listed = (await get(bill(id))).json()
    expect(
      listed.entries.map(
        ({ item, status }: { item: { name: string }; status: string }) => [
          item.name,
          status,
        ],
      ),
    ).toEqual([
      ['Servo SG90', 'short'],
      ['PLA blanc', 'low'],
    ])
    // The status follows the stock.
    await harness.database.inventory.adjust(servos.id, admin.id, {
      version: 1,
      delta: 10,
      reason: 'PURCHASE',
      note: null,
    })
    expect((await get(bill(id))).json()).toMatchObject({
      entries: [
        { status: 'ok', shortage: 0, item: { quantity: 13 } },
        { status: 'low' },
      ],
    })
  })

  it('adds an item once per project and refuses unknown resources', async () => {
    const { id } = await project()
    const used = await item()
    const first = (await add(id, used.id, 1)).json()
    // A second addition, from another profile, returns the existing line.
    const twice = await send(
      'POST',
      bill(id),
      { itemId: used.id, quantity: 2, note: null },
      { cookie: admin.cookie },
    )
    expect(twice.statusCode).toBe(409)
    expect(twice.json()).toEqual({
      error: { code: 'CONFLICT' },
      current: first,
    })
    // The same item may be listed by another project.
    expect((await add((await project()).id, used.id, 1)).statusCode).toBe(201)
    expect((await add(unknownId, used.id, 1)).statusCode).toBe(404)
    expect((await add(id, unknownId, 1)).statusCode).toBe(404)
    expect((await get(bill(unknownId))).statusCode).toBe(404)
    expect((await get('/api/v1/projects/not-an-id/materials')).statusCode).toBe(
      400,
    )
    const invalid = [
      { itemId: used.id, quantity: 0, note: null },
      { itemId: used.id, quantity: 1.5, note: null },
      { itemId: used.id, quantity: 1_000_001, note: null },
      { itemId: used.id, quantity: 1, note: 'x'.repeat(501) },
      { itemId: 'servo', quantity: 1, note: null },
      { itemId: used.id, quantity: 1, note: null, status: 'ok' },
    ]
    for (const payload of invalid)
      expect((await send('POST', bill(id), payload)).statusCode).toBe(400)
  })

  it('bounds the lines of a bill', async () => {
    const { id } = await project()
    for (let index = 0; index < maxProjectMaterials; index++) {
      const { id: itemId } = await item({ name: `Vis ${index}` })
      await harness.database.materials.add(id, {
        itemId,
        quantity: 1,
        note: null,
      })
    }
    const extra = await item({ name: 'Vis en trop' })
    const refused = await add(id, extra.id, 1)
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({
      error: { code: 'MATERIAL_LIMIT', params: { limit: maxProjectMaterials } },
    })
    expect((await get(bill(id))).json().entries).toHaveLength(
      maxProjectMaterials,
    )
  })

  it('updates and removes a line with the known version only', async () => {
    const { id } = await project()
    const used = await item()
    const line = (await add(id, used.id, 1)).json()
    const url = `${bill(id)}/${line.id}`
    const updated = await send('PATCH', url, {
      version: 1,
      quantity: 3,
      note: 'Deux de rechange',
    })
    expect(updated.statusCode).toBe(200)
    expect(updated.json()).toMatchObject({
      quantity: 3,
      note: 'Deux de rechange',
      version: 2,
      status: 'low',
    })
    const stale = await send(
      'PATCH',
      url,
      { version: 1, quantity: 9, note: null },
      { cookie: admin.cookie },
    )
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({
      error: { code: 'CONFLICT' },
      current: updated.json(),
    })
    const staleRemoval = await send('DELETE', url + '?version=1')
    expect(staleRemoval.statusCode).toBe(409)
    expect(staleRemoval.json().current).toEqual(updated.json())
    expect((await send('DELETE', url)).statusCode).toBe(400)
    // A line of another project is not reachable through this one.
    const other = (await project()).id
    expect(
      (await send('DELETE', `${bill(other)}/${line.id}?version=2`)).statusCode,
    ).toBe(404)
    expect((await send('DELETE', url + '?version=2')).statusCode).toBe(204)
    expect((await get(bill(id))).json().entries).toEqual([])
    // The item stays in the inventory.
    expect(await harness.database.inventory.get(used.id)).toMatchObject({
      quantity: 3,
    })
    expect(
      (await send('PATCH', url, { version: 2, quantity: 1, note: null }))
        .statusCode,
    ).toBe(404)
    expect((await send('DELETE', url + '?version=2')).statusCode).toBe(404)
  })
})

describe('consumption for a project', () => {
  const consume = (
    projectId: string,
    materials: object[],
    options?: Parameters<typeof send>[3],
  ) => send('POST', bill(projectId) + '/consumption', { materials }, options)
  const chosen = (line: {
    id: string
    version: number
    item: { version: number }
  }) => ({ id: line.id, version: line.version, itemVersion: line.item.version })

  it('uses the chosen lines in one go and notes the project in the journal', async () => {
    const { id } = await project('Robot suiveur')
    const servos = await item()
    const pla = await item(filament)
    const unused = await item({ name: 'Roue' })
    const lines = [
      (await add(id, servos.id, 2)).json(),
      (await add(id, pla.id, 120)).json(),
      (await add(id, unused.id, 1)).json(),
    ]
    const response = await consume(id, lines.slice(0, 2).map(chosen))
    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({
      entries: [
        { item: { quantity: 1, version: 2 }, status: 'short', shortage: 1 },
        { item: { quantity: 380, version: 2 }, status: 'ok' },
        // A line not chosen keeps its stock.
        { item: { quantity: 3, version: 1 }, status: 'ok' },
      ],
    })
    const journal = await get(`/api/v1/inventory/${servos.id}/adjustments`)
    expect(journal.json().entries[0]).toEqual({
      id: expect.any(String),
      delta: -2,
      quantityAfter: 1,
      reason: 'USE',
      note: 'Projet : Robot suiveur',
      createdAt: expect.any(String),
      author: 'Test Learner',
    })
    expect(
      (await get(`/api/v1/inventory/${pla.id}/adjustments`)).json().entries[0],
    ).toMatchObject({ delta: -120, quantityAfter: 380, reason: 'USE' })
    // The note follows the language of the profile who consumed.
    const line = response.json().entries[1]
    await consume(id, [chosen(line)], {
      cookie: admin.cookie,
      language: 'en-GB,en;q=0.8',
    })
    expect(
      (await get(`/api/v1/inventory/${pla.id}/adjustments`)).json().entries[0],
    ).toMatchObject({
      quantityAfter: 260,
      note: 'Project: Robot suiveur',
      author: 'Test Admin',
    })
  })

  it('refuses the whole consumption when one line lacks stock', async () => {
    const { id } = await project()
    const servos = await item()
    const pla = await item(filament)
    const covered = (await add(id, pla.id, 100)).json()
    const short = (await add(id, servos.id, 5)).json()
    const refused = await consume(id, [chosen(covered), chosen(short)])
    expect(refused.statusCode).toBe(400)
    expect(refused.json()).toEqual({
      error: { code: 'INSUFFICIENT_STOCK', params: { count: 1 } },
      shortages: [
        {
          materialId: short.id,
          itemId: servos.id,
          name: 'Servo SG90',
          unit: 'PIECE',
          required: 5,
          available: 3,
          shortage: 2,
        },
      ],
    })
    // No partial consumption: neither stock nor journal moved.
    for (const { id: itemId, quantity } of [
      { id: pla.id, quantity: 500 },
      { id: servos.id, quantity: 3 },
    ]) {
      expect(await harness.database.inventory.get(itemId)).toMatchObject({
        quantity,
        version: 1,
      })
      expect(await harness.database.inventory.history(itemId, 0, 10)).toEqual([
        expect.objectContaining({ reason: 'CORRECTION' }),
      ])
    }
  })

  it('refuses stale versions with the current bill', async () => {
    const { id } = await project()
    const servos = await item()
    const line = (await add(id, servos.id, 1)).json()
    // Another profile used a servo meanwhile.
    await harness.database.inventory.adjust(servos.id, admin.id, {
      version: 1,
      delta: -1,
      reason: 'USE',
      note: null,
    })
    const stale = await consume(id, [chosen(line)])
    expect(stale.statusCode).toBe(409)
    const current = (await get(bill(id))).json()
    expect(stale.json()).toEqual({ error: { code: 'CONFLICT' }, current })
    expect(current.entries[0].item).toMatchObject({ quantity: 2, version: 2 })
    // A stale line version, or a line of another project, is refused too.
    const changed = (
      await send('PATCH', `${bill(id)}/${line.id}`, {
        version: 1,
        quantity: 2,
        note: null,
      })
    ).json()
    expect(
      (await consume(id, [chosen({ ...changed, version: 1 })])).statusCode,
    ).toBe(409)
    const other = (await project()).id
    expect((await consume(other, [chosen(changed)])).statusCode).toBe(409)
    expect((await consume(unknownId, [chosen(changed)])).statusCode).toBe(404)
    expect(await harness.database.inventory.get(servos.id)).toMatchObject({
      quantity: 2,
      version: 2,
    })
    // The versions now shown are accepted.
    expect((await consume(id, [chosen(changed)])).statusCode).toBe(201)
    expect(await harness.database.inventory.get(servos.id)).toMatchObject({
      quantity: 0,
      version: 3,
    })
  })

  it('validates the chosen lines', async () => {
    const { id } = await project()
    const line = { id: unknownId, version: 1, itemVersion: 1 }
    for (const materials of [
      [],
      [line, line],
      [{ ...line, version: 0 }],
      [{ ...line, quantity: 5 }],
    ])
      expect((await consume(id, materials)).statusCode).toBe(400)
  })
})

describe('inventory items used by a bill', () => {
  it('refuses to delete an item a project uses, until it leaves the bill', async () => {
    const first = await project()
    const second = await project()
    const used = await item()
    const lines = [
      (await add(first.id, used.id, 1)).json(),
      (await add(second.id, used.id, 1)).json(),
    ]
    const url = `/api/v1/inventory/${used.id}`
    const refused = await send('DELETE', url + '?version=1')
    expect(refused.statusCode).toBe(409)
    expect(refused.json()).toEqual({
      error: { code: 'ITEM_IN_USE', params: { count: 2 } },
    })
    // A stale version still reads as a conflict, with the newer state.
    expect((await send('DELETE', url + '?version=9')).json()).toMatchObject({
      error: { code: 'CONFLICT' },
      current: { id: used.id, version: 1 },
    })
    for (const [index, { id }] of [first, second].entries())
      await send('DELETE', `${bill(id)}/${lines[index].id}?version=1`)
    expect((await send('DELETE', url + '?version=1')).statusCode).toBe(204)
  })
})

describe('bill of materials notices', () => {
  it('publishes each accepted write once committed, never a refusal', async () => {
    const { id } = await project('Notices')
    const servos = await item({ name: 'Servo notices', quantity: 1 })
    const lines = bill(id)
    const changed = {
      type: 'project.materials.changed',
      projectId: id,
      by: learner.id,
    }
    journal.length = 0

    const line = (await add(id, servos.id, 1)).json()
    const url = `${lines}/${line.id}`
    expect(journal).toEqual([changed])
    journal.length = 0
    expect(
      (await send('PATCH', url, { version: 1, quantity: 2, note: null }))
        .statusCode,
    ).toBe(200)
    expect(journal).toEqual([changed])

    journal.length = 0
    const use = [{ id: line.id, version: 2, itemVersion: 1 }]
    const refusals = [
      // Already listed, stale versions, unknown resources, no stock.
      await add(id, servos.id, 1),
      await send('PATCH', url, { version: 1, quantity: 1, note: null }),
      await send('DELETE', url + '?version=1'),
      await add(unknownId, servos.id, 1),
      await send('POST', lines + '/consumption', {
        materials: [{ ...use[0], itemVersion: 9 }],
      }),
      await send('POST', lines + '/consumption', { materials: use }),
      await send('POST', `${bill(unknownId)}/consumption`, { materials: use }),
      await send('DELETE', `/api/v1/inventory/${servos.id}?version=1`),
    ]
    expect(refusals.map(({ statusCode }) => statusCode)).toEqual([
      409, 409, 409, 404, 409, 400, 404, 409,
    ])
    expect(journal).toEqual([])

    expect(
      (await send('PATCH', url, { version: 2, quantity: 1, note: null }))
        .statusCode,
    ).toBe(200)
    journal.length = 0
    const consumed = await send('POST', lines + '/consumption', {
      materials: [{ ...use[0], version: 3 }],
    })
    expect(consumed.statusCode).toBe(201)
    // The notice follows the committed consumption.
    expect(journal).toEqual([
      'consumed',
      { ...changed, type: 'project.materials.consumed' },
    ])

    journal.length = 0
    expect((await send('DELETE', url + '?version=3')).statusCode).toBe(204)
    expect(journal).toEqual([changed])
  })
})
