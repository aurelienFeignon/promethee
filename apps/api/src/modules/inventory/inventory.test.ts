import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { RealtimeEvent } from '@promethee/contracts'
import { createHarness, origin } from '../../test/harness'
import { createEventBus } from '../events/bus'

type Harness = Awaited<ReturnType<typeof createHarness>>
const endpoint = '/api/v1/inventory'
const unknownId = 'e34ef71b-69df-449b-bdd3-b3e21d199d03'
const filament = {
  name: '  PETG noir  ',
  category: 'FILAMENT',
  unit: 'GRAM',
  quantity: 750,
  lowStockThreshold: 200,
  location: '  Armoire 2  ',
  note: '',
} as const

let harness: Harness
let learner: string
let learnerId: string
let admin: string
/** Committed adjustments and published notices, in their order. */
const journal: (RealtimeEvent | 'adjusted')[] = []

beforeAll(async () => {
  const events = createEventBus()
  events.subscribe((event) => journal.push(event))
  harness = await createHarness((database) => ({
    inventory: {
      ...database.inventory,
      adjust: async (...args) => {
        const result = await database.inventory.adjust(...args)
        if ('item' in result) journal.push('adjusted')
        return result
      },
    },
    events,
  }))
  const signedIn = await harness.signIn('LEARNER')
  learner = signedIn.cookie
  learnerId = signedIn.id
  admin = (await harness.signIn('ADMIN')).cookie
})

afterAll(() => harness.close())

const send = (
  method: 'POST' | 'PATCH' | 'DELETE',
  url: string,
  payload?: object,
  { cookie = learner, from = origin } = {},
) =>
  harness.app.inject({
    method,
    url,
    headers: { cookie, origin: from },
    payload,
  })
const get = (url: string, cookie = admin) =>
  harness.app.inject({ url, headers: { cookie } })
/** The item as listed, or undefined once it has been deleted. */
async function listed(id: string) {
  for (let page = 1; ; page++) {
    const { entries, hasMore } = (await get(`${endpoint}?page=${page}`)).json()
    const item = entries.find((entry: { id: string }) => entry.id === id)
    if (item || !hasMore) return item
  }
}
const create = (payload: object, cookie = learner) =>
  send('POST', endpoint, payload, { cookie })
const adjust = (id: string, payload: object, cookie = learner) =>
  send('POST', `${endpoint}/${id}/adjustments`, payload, { cookie })

describe('inventory access', () => {
  it('requires a session and checks the origin of every write', async () => {
    const created = (await create({ ...filament, name: 'Origin' })).json()
    const item = `${endpoint}/${created.id}`
    expect((await harness.app.inject(endpoint)).statusCode).toBe(401)
    expect((await harness.app.inject(item)).statusCode).toBe(401)
    expect(
      (
        await harness.app.inject({
          method: 'POST',
          url: endpoint,
          headers: { origin },
          payload: filament,
        })
      ).json(),
    ).toEqual({ error: { code: 'UNAUTHENTICATED' } })
    const elsewhere = { from: 'https://elsewhere.example' }
    const writes = await Promise.all([
      send('POST', endpoint, filament, elsewhere),
      send('PATCH', item, { ...filament, version: 1 }, elsewhere),
      send('DELETE', item + '?version=1', undefined, elsewhere),
      send(
        'POST',
        item + '/adjustments',
        { version: 1, delta: 1, reason: 'PURCHASE', note: null },
        elsewhere,
      ),
    ])
    expect(writes.map(({ statusCode }) => statusCode)).toEqual([
      403, 403, 403, 403,
    ])
    // Nothing changed.
    expect(await listed(created.id)).toEqual(created)
  })
})

describe('inventory items', () => {
  it('creates a shared item and opens its journal with the initial count', async () => {
    const response = await create(filament)
    expect(response.statusCode).toBe(201)
    const item = response.json()
    expect(item).toEqual({
      id: expect.any(String),
      name: 'PETG noir',
      category: 'FILAMENT',
      unit: 'GRAM',
      quantity: 750,
      lowStockThreshold: 200,
      lowStock: false,
      location: 'Armoire 2',
      note: null,
      version: 1,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    })
    // Another profile of the household reads the same item.
    expect(await listed(item.id)).toEqual(item)
    expect((await get(`${endpoint}/${item.id}`)).json()).toEqual(item)
    expect((await get(`${endpoint}/${item.id}/adjustments`)).json()).toEqual({
      entries: [
        {
          id: expect.any(String),
          delta: 750,
          quantityAfter: 750,
          reason: 'CORRECTION',
          note: null,
          createdAt: expect.any(String),
          author: 'Test Learner',
        },
      ],
      hasMore: false,
    })
    const empty = (await create({ ...filament, quantity: 0 })).json()
    expect(empty.lowStock).toBe(true)
    expect(
      (await get(`${endpoint}/${empty.id}/adjustments`)).json().entries,
    ).toEqual([])
  })

  it('validates the closed lists, bounds and unknown fields', async () => {
    const invalid = [
      { ...filament, name: '   ' },
      { ...filament, category: 'FOOD' },
      { ...filament, unit: 'LITRE' },
      { ...filament, quantity: -1 },
      { ...filament, quantity: 1.5 },
      { ...filament, quantity: 1_000_001 },
      { ...filament, lowStockThreshold: -1 },
      { ...filament, location: 'x'.repeat(101) },
      { ...filament, owner: 'someone' },
    ]
    for (const payload of invalid)
      expect((await create(payload)).statusCode).toBe(400)
    expect((await get(`${endpoint}/not-an-id/adjustments`)).statusCode).toBe(
      400,
    )
    expect((await get(`${endpoint}/not-an-id`)).statusCode).toBe(400)
    expect((await get(`${endpoint}/${unknownId}`)).json()).toEqual({
      error: { code: 'NOT_FOUND' },
    })
    expect((await get(`${endpoint}/${unknownId}/adjustments`)).statusCode).toBe(
      404,
    )
  })

  it('updates the metadata with the known version and returns the newer state otherwise', async () => {
    const item = (await create({ ...filament, name: 'Vis M3' })).json()
    const url = `${endpoint}/${item.id}`
    const metadata = {
      name: 'Vis M3 × 12',
      category: 'HARDWARE',
      lowStockThreshold: null,
      location: null,
      note: '  Inox  ',
    }
    const updated = await send('PATCH', url, { ...metadata, version: 1 })
    expect(updated.statusCode).toBe(200)
    expect(updated.json()).toMatchObject({
      ...metadata,
      note: 'Inox',
      unit: 'GRAM',
      quantity: 750,
      version: 2,
      lowStock: false,
    })
    // Neither the quantity nor the unit is part of the metadata.
    for (const field of [{ quantity: 1 }, { unit: 'PIECE' }])
      expect(
        (await send('PATCH', url, { ...metadata, version: 2, ...field }))
          .statusCode,
      ).toBe(400)
    const stale = await send(
      'PATCH',
      url,
      { ...metadata, name: 'Old', version: 1 },
      { cookie: admin },
    )
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({
      error: { code: 'CONFLICT' },
      current: updated.json(),
    })
    expect(
      (
        await send('PATCH', `${endpoint}/${unknownId}`, {
          ...metadata,
          version: 1,
        })
      ).statusCode,
    ).toBe(404)
  })

  it('deletes an item with its journal', async () => {
    const item = (await create(filament)).json()
    const url = `${endpoint}/${item.id}`
    expect(
      (
        await adjust(item.id, {
          version: 1,
          delta: -50,
          reason: 'USE',
          note: null,
        })
      ).statusCode,
    ).toBe(201)
    // The deletion carries the version known: version 1 is stale.
    expect((await send('DELETE', url)).statusCode).toBe(400)
    const stale = await send('DELETE', url + '?version=1', undefined, {
      cookie: admin,
    })
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toMatchObject({
      error: { code: 'CONFLICT' },
      current: { id: item.id, quantity: 700, version: 2 },
    })
    expect(await listed(item.id)).toBeDefined()
    expect(
      (await send('DELETE', url + '?version=2', undefined, { cookie: admin }))
        .statusCode,
    ).toBe(204)
    expect(await listed(item.id)).toBeUndefined()
    expect((await get(url + '/adjustments')).statusCode).toBe(404)
    expect(await harness.database.inventory.history(item.id, 0, 10)).toEqual([])
    expect((await send('DELETE', url + '?version=2')).statusCode).toBe(404)
  })
})

describe('inventory list', () => {
  it('filters by category, low stock and name, sorted by name', async () => {
    const scoped = await createHarness((database) => ({
      inventory: database.inventory,
    }))
    try {
      const cookie = (await scoped.signIn('LEARNER')).cookie
      const add = (payload: object) =>
        scoped.app.inject({
          method: 'POST',
          url: endpoint,
          headers: { cookie, origin },
          payload: { ...filament, ...payload },
        })
      const list = async (query = '') =>
        (
          await scoped.app.inject({
            url: endpoint + query,
            headers: { cookie },
          })
        )
          .json()
          .entries.map((item: { name: string }) => item.name)
      await add({
        name: 'Résistance 220 Ω',
        category: 'ELECTRONICS',
        unit: 'PIECE',
        quantity: 3,
        lowStockThreshold: 5,
      })
      await add({ name: 'PLA blanc', quantity: 200, lowStockThreshold: 200 })
      await add({
        name: 'ESP32',
        category: 'ELECTRONICS',
        unit: 'PIECE',
        quantity: 2,
        lowStockThreshold: null,
      })
      await add({
        name: 'Fil de cuivre',
        category: 'CONSUMABLE',
        unit: 'METER',
        quantity: 0,
        lowStockThreshold: null,
      })
      expect(await list()).toEqual([
        'ESP32',
        'Fil de cuivre',
        'PLA blanc',
        'Résistance 220 Ω',
      ])
      expect(await list('?category=ELECTRONICS')).toEqual([
        'ESP32',
        'Résistance 220 Ω',
      ])
      // At or below the threshold; no threshold means no alert.
      expect(await list('?lowStock=true')).toEqual([
        'PLA blanc',
        'Résistance 220 Ω',
      ])
      expect(await list('?lowStock=true&category=FILAMENT')).toEqual([
        'PLA blanc',
      ])
      expect(await list('?search=%20pla%20')).toEqual(['PLA blanc'])
      expect(await list('?search=zzz')).toEqual([])
      const invalid = await scoped.app.inject({
        url: endpoint + '?category=FOOD',
        headers: { cookie },
      })
      expect(invalid.statusCode).toBe(400)
    } finally {
      await scoped.close()
    }
  })

  it('pages the list and the journal', async () => {
    const scoped = await createHarness((database) => ({
      inventory: database.inventory,
    }))
    try {
      const account = await scoped.signIn('ADMIN')
      for (let index = 0; index < 51; index++)
        await scoped.database.inventory.create(account.id, {
          ...filament,
          name: `Item ${String(index).padStart(2, '0')}`,
          location: null,
          note: null,
        })
      const page = (query: string) =>
        scoped.app
          .inject({
            url: endpoint + query,
            headers: { cookie: account.cookie },
          })
          .then((response) => response.json())
      const first = await page('')
      expect(first.entries).toHaveLength(50)
      expect(first.hasMore).toBe(true)
      const second = await page('?page=2')
      expect(second.entries.map((item: { name: string }) => item.name)).toEqual(
        ['Item 50'],
      )
      expect(second.hasMore).toBe(false)

      const id = first.entries[0].id
      for (let version = 1; version <= 21; version++)
        await scoped.database.inventory.adjust(id, account.id, {
          version,
          delta: -1,
          reason: 'USE',
          note: null,
        })
      const journal = await page(`/${id}/adjustments`)
      expect(journal.hasMore).toBe(true)
      expect(journal.entries).toHaveLength(20)
      // Newest first, even within the same millisecond.
      expect(journal.entries[0].quantityAfter).toBe(729)
      expect(journal.entries[19].quantityAfter).toBe(748)
      const rest = await page(`/${id}/adjustments?page=2`)
      expect(
        rest.entries.map((entry: { delta: number }) => entry.delta),
      ).toEqual([-1, 750])
      expect(rest.hasMore).toBe(false)
    } finally {
      await scoped.close()
    }
  })
})

describe('inventory adjustments', () => {
  it('records an adjustment, refuses a negative stock and never overwrites a newer version', async () => {
    const item = (
      await create({ ...filament, quantity: 10, lowStockThreshold: 5 })
    ).json()
    const added = await adjust(item.id, {
      version: 1,
      delta: 5,
      reason: 'PURCHASE',
      note: ' Commande ',
    })
    expect(added.statusCode).toBe(201)
    expect(added.json()).toEqual({
      item: expect.objectContaining({
        quantity: 15,
        version: 2,
        lowStock: false,
      }),
      adjustment: {
        id: expect.any(String),
        delta: 5,
        quantityAfter: 15,
        reason: 'PURCHASE',
        note: 'Commande',
        createdAt: expect.any(String),
        author: 'Test Learner',
      },
    })

    // The version known by the client is stale: the newer state comes back.
    const stale = await adjust(
      item.id,
      { version: 1, delta: -1, reason: 'USE', note: null },
      admin,
    )
    expect(stale.statusCode).toBe(409)
    expect(stale.json()).toEqual({
      error: { code: 'CONFLICT' },
      current: added.json().item,
    })

    const negative = await adjust(item.id, {
      version: 2,
      delta: -16,
      reason: 'USE',
      note: null,
    })
    expect(negative.statusCode).toBe(400)
    expect(negative.json()).toEqual({
      error: { code: 'INSUFFICIENT_STOCK', params: { quantity: 15 } },
    })
    const tooLarge = await adjust(item.id, {
      version: 2,
      delta: 1_000_000,
      reason: 'PURCHASE',
      note: null,
    })
    expect(tooLarge.json()).toEqual({ error: { code: 'INVALID_REQUEST' } })
    for (const payload of [
      { version: 2, delta: 0, reason: 'USE', note: null },
      { version: 2, delta: 1, reason: 'GIFT', note: null },
      { version: 2, delta: 0.5, reason: 'USE', note: null },
      { version: 0, delta: 1, reason: 'USE', note: null },
      { version: 2, delta: 1, reason: 'USE', note: 'x'.repeat(501) },
    ])
      expect((await adjust(item.id, payload)).statusCode).toBe(400)

    // Emptying the stock is allowed and raises the low-stock flag.
    const emptied = await adjust(
      item.id,
      { version: 2, delta: -15, reason: 'LOSS', note: null },
      admin,
    )
    expect(emptied.json().item).toMatchObject({
      quantity: 0,
      version: 3,
      lowStock: true,
    })
    const journal = (await get(`${endpoint}/${item.id}/adjustments`)).json()
    expect(
      journal.entries.map(
        ({ delta, quantityAfter, reason, author }: Record<string, unknown>) => [
          delta,
          quantityAfter,
          reason,
          author,
        ],
      ),
    ).toEqual([
      [-15, 0, 'LOSS', 'Test Admin'],
      [5, 15, 'PURCHASE', 'Test Learner'],
      [10, 10, 'CORRECTION', 'Test Learner'],
    ])
    expect(
      (
        await adjust(unknownId, {
          version: 1,
          delta: 1,
          reason: 'USE',
          note: null,
        })
      ).statusCode,
    ).toBe(404)
  })

  it('lets one of two simultaneous adjustments of the same version win', async () => {
    const item = (await create({ ...filament, quantity: 10 })).json()
    const outcomes = await Promise.all([
      adjust(item.id, { version: 1, delta: -3, reason: 'USE', note: null }),
      adjust(
        item.id,
        { version: 1, delta: 4, reason: 'PURCHASE', note: null },
        admin,
      ),
    ])
    expect(outcomes.map(({ statusCode }) => statusCode).sort()).toEqual([
      201, 409,
    ])
    const winner = outcomes.find(({ statusCode }) => statusCode === 201)!.json()
    const loser = outcomes.find(({ statusCode }) => statusCode === 409)!.json()
    expect(loser.current).toEqual(winner.item)
    expect(await listed(item.id)).toEqual(winner.item)
  })
})

describe('interleaved writes', () => {
  const statuses = (responses: { statusCode: number }[]) =>
    responses.map(({ statusCode }) => statusCode).sort()

  it('orders an adjustment and a metadata edit of the same version', async () => {
    for (let round = 0; round < 5; round++) {
      const item = (await create({ ...filament, quantity: 10 })).json()
      const url = `${endpoint}/${item.id}`
      const outcomes = await Promise.all([
        adjust(item.id, { version: 1, delta: -3, reason: 'USE', note: null }),
        send(
          'PATCH',
          url,
          {
            name: 'Renamed',
            category: 'FILAMENT',
            lowStockThreshold: null,
            location: null,
            note: null,
            version: 1,
          },
          { cookie: admin },
        ),
      ])
      // One write wins, the other gets the newer state: never a 500.
      expect(statuses(outcomes)).toEqual(
        outcomes[0].statusCode === 201 ? [201, 409] : [200, 409],
      )
      const final = await listed(item.id)
      expect(final.version).toBe(2)
      const loser = outcomes.find(({ statusCode }) => statusCode === 409)!
      expect(loser.json().current).toEqual(final)
      const journal = (await get(url + '/adjustments')).json().entries
      // The journal holds the adjustment only when it won.
      expect(journal.length).toBe(outcomes[0].statusCode === 201 ? 2 : 1)
      expect(final.quantity).toBe(outcomes[0].statusCode === 201 ? 7 : 10)
    }
  })

  it('orders an adjustment and a deletion of the same version', async () => {
    for (let round = 0; round < 5; round++) {
      const item = (await create({ ...filament, quantity: 10 })).json()
      const url = `${endpoint}/${item.id}`
      const [adjusted, deleted] = await Promise.all([
        adjust(item.id, {
          version: 1,
          delta: 2,
          reason: 'PURCHASE',
          note: null,
        }),
        send('DELETE', url + '?version=1', undefined, { cookie: admin }),
      ])
      if (deleted.statusCode === 204) {
        // The deletion went first: the adjustment finds nothing.
        expect(adjusted.statusCode).toBe(404)
        expect(await listed(item.id)).toBeUndefined()
      } else {
        expect(adjusted.statusCode).toBe(201)
        expect(deleted.statusCode).toBe(409)
        expect(deleted.json().current).toEqual(adjusted.json().item)
        expect(await listed(item.id)).toMatchObject({
          quantity: 12,
          version: 2,
        })
      }
    }
  })
})

describe('inventory notices', () => {
  it('publishes each accepted write once committed, never a refusal', async () => {
    journal.length = 0
    const item = (await create({ ...filament, name: 'Notices' })).json()
    const url = `${endpoint}/${item.id}`
    const changed = {
      type: 'inventory.changed',
      itemId: item.id,
      by: learnerId,
    }
    expect(journal).toEqual([changed])

    journal.length = 0
    const metadata = {
      name: 'Notices 2',
      category: 'FILAMENT',
      lowStockThreshold: null,
      location: null,
      note: null,
      version: 1,
    }
    expect((await send('PATCH', url, metadata)).statusCode).toBe(200)
    expect(journal).toEqual([changed])

    journal.length = 0
    const use = { version: 2, delta: -50, reason: 'USE', note: null }
    expect((await adjust(item.id, use)).statusCode).toBe(201)
    // The notice follows the committed adjustment.
    expect(journal).toEqual(['adjusted', changed])

    journal.length = 0
    const refusals = [
      // Stale versions.
      await send('PATCH', url, metadata),
      await adjust(item.id, use),
      await send('DELETE', url + '?version=1'),
      // A negative stock, an invalid body, unknown items, another origin.
      await adjust(item.id, { ...use, version: 3, delta: -10_000 }),
      await adjust(item.id, { ...use, version: 3, reason: 'GIFT' }),
      await adjust(unknownId, { ...use, version: 3 }),
      await send('DELETE', `${endpoint}/${unknownId}?version=1`),
      await send('DELETE', url + '?version=3', undefined, {
        from: 'https://elsewhere.example',
      }),
    ]
    expect(refusals.map(({ statusCode }) => statusCode)).toEqual([
      409, 409, 409, 400, 400, 404, 404, 403,
    ])
    expect(journal).toEqual([])

    expect((await send('DELETE', url + '?version=3')).statusCode).toBe(204)
    expect(journal).toEqual([changed])
  })
})
