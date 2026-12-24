// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InventoryItem } from '@promethee/api-client'
import { InventoryPage } from './InventoryPage'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const uuid = (suffix: number) =>
  `00000000-0000-4000-8000-${String(suffix).padStart(12, '0')}`
const at = '2026-12-24T10:00:00.000Z'

function item(suffix: number, overrides: Partial<InventoryItem> = {}) {
  return {
    id: uuid(suffix),
    name: `Article ${suffix}`,
    category: 'HARDWARE',
    unit: 'PIECE',
    quantity: 3,
    lowStockThreshold: null,
    lowStock: false,
    location: null,
    note: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
    ...overrides,
  } satisfies InventoryItem
}

const page = (...entries: InventoryItem[]) => ({
  body: { entries, hasMore: false },
})

function renderPage(language: 'fr' | 'en' = 'fr') {
  return renderWithProviders(<InventoryPage userId={learner.id} />, {
    route: '/workshop/inventory',
    language,
  })
}

const card = async (name: string) =>
  within(
    (await screen.findByRole('heading', { name, level: 2 })).closest(
      'section',
    )!,
  )
const statuses = () =>
  screen.getAllByRole('status').map(({ textContent }) => textContent)

it('announces loading, then invites to add a first item', async () => {
  const reply = deferred<{ body: unknown }>()
  mockApi({ 'GET /inventory': () => reply.promise })
  await renderPage()

  expect(statuses()).toContain('Chargement de l’inventaire…')
  expect(document.title).toBe('Inventaire de l’atelier · Prométhée')
  reply.resolve(page())
  expect(await screen.findByText('L’inventaire est vide.')).toBeTruthy()
  expect(screen.getByText(/Ajoute un premier article/)).toBeTruthy()
  expect(statuses()).toContain('Aucun article affiché')
  expect(
    screen.getByRole('link', { name: 'Tous les projets' }).getAttribute('href'),
  ).toBe('/projects')
})

it('shows each item with a labelled low-stock badge', async () => {
  mockApi({
    'GET /inventory': page(
      item(1, {
        name: 'Résistance 220 Ω',
        category: 'ELECTRONICS',
        lowStockThreshold: 5,
        lowStock: true,
        location: 'Tiroir A-01',
        note: 'Pour les LED',
      }),
      item(2, {
        name: 'PETG noir',
        category: 'FILAMENT',
        unit: 'GRAM',
        quantity: 750,
      }),
    ),
  })
  await renderPage()

  const low = await card('Résistance 220 Ω')
  expect(low.getByText('Électronique')).toBeTruthy()
  expect(low.getByText('Stock bas')).toBeTruthy()
  expect(low.getByText('En stock : 3 pièces')).toBeTruthy()
  expect(low.getByText('Seuil bas : 5 pièces')).toBeTruthy()
  expect(low.getByText('Emplacement : Tiroir A-01')).toBeTruthy()
  expect(low.getByText('Pour les LED')).toBeTruthy()
  expect(
    low.getByRole('button', { name: 'Ajuster le stock de Résistance 220 Ω' }),
  ).toBeTruthy()

  const spool = await card('PETG noir')
  expect(spool.getByText('En stock : 750 g')).toBeTruthy()
  expect(spool.queryByText('Stock bas')).toBeNull()
  expect(spool.queryByText(/Seuil bas/)).toBeNull()
  expect(statuses()).toContain('2 articles affichés')
})

it('reads the same inventory in English', async () => {
  mockApi({
    'GET /inventory': page(
      item(1, {
        name: 'Copper wire',
        unit: 'METER',
        quantity: 1,
        lowStock: true,
      }),
    ),
  })
  await renderPage('en')
  const wire = await card('Copper wire')
  expect(wire.getByText('In stock: 1 m')).toBeTruthy()
  expect(wire.getByText('Low stock')).toBeTruthy()
  expect(wire.getByText('Hardware')).toBeTruthy()
})

it('filters by category, low stock and name, then clears the filters', async () => {
  const user = userEvent.setup()
  const api = mockApi({
    'GET /inventory': ({ url }) =>
      url.search === '?page=1' ? page(item(1)) : page(),
  })
  await renderPage()
  await card('Article 1')
  const queries = () =>
    api.calls.map(({ url }) => decodeURIComponent(url.search))

  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Catégorie' }),
    'TOOL',
  )
  await user.click(
    screen.getByRole('checkbox', { name: 'Stock bas seulement' }),
  )
  await user.type(
    screen.getByRole('searchbox', { name: 'Rechercher par nom' }),
    ' vis ',
  )
  expect(
    await screen.findByText('Aucun article ne correspond à ces filtres.'),
  ).toBeTruthy()
  await waitFor(() =>
    expect(queries()).toContain(
      '?page=1&category=TOOL&lowStock=true&search=vis',
    ),
  )
  // The search waits for a pause in typing.
  expect(queries().filter((query) => query.includes('search='))).toHaveLength(1)
  await user.selectOptions(
    screen.getByRole('combobox', { name: 'Catégorie' }),
    'Toutes les catégories',
  )
  await waitFor(() =>
    expect(queries()).toContain('?page=1&lowStock=true&search=vis'),
  )
  expect(queries()).toContain('?page=1&category=TOOL')
  expect(queries()).toContain('?page=1&category=TOOL&lowStock=true')

  await user.click(
    await screen.findByRole('button', { name: 'Effacer les filtres' }),
  )
  await card('Article 1')
  expect(
    (
      screen.getByRole('searchbox', {
        name: 'Rechercher par nom',
      }) as HTMLInputElement
    ).value,
  ).toBe('')
  expect(
    (
      screen.getByRole('checkbox', {
        name: 'Stock bas seulement',
      }) as HTMLInputElement
    ).checked,
  ).toBe(false)
})

it('reports a loading error and retries', async () => {
  const user = userEvent.setup()
  let calls = 0
  mockApi({
    'GET /inventory': () =>
      ++calls === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : page(item(1)),
  })
  await renderPage()
  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Réessayer' }))
  await card('Article 1')
})

it('pages through a long inventory', async () => {
  const user = userEvent.setup()
  mockApi({
    'GET /inventory': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? { body: { entries: [item(1)], hasMore: true } }
        : page(item(2)),
  })
  await renderPage()
  await card('Article 1')
  await user.click(screen.getByRole('button', { name: 'Page suivante' }))
  await card('Article 2')
  // No search typed: the search delay must not bring back page 1.
  await new Promise((resolve) => setTimeout(resolve, 400))
  expect(screen.getByText('Page 2')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Article 1' })).toBeNull()
})

it('creates an item after checking the form', async () => {
  const user = userEvent.setup()
  const created = item(9, { name: 'Vis M3', quantity: 40 })
  const api = mockApi({
    'GET /inventory': page(),
    'POST /inventory': ({ body }) =>
      (body as { name: string }).name === 'Panne'
        ? apiError('INTERNAL_ERROR', 500)
        : { status: 201, body: created },
  })
  await renderPage()
  await screen.findByText('L’inventaire est vide.')
  await user.click(screen.getByRole('button', { name: 'Nouvel article' }))
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Nouvel article' }),
  )
  const name = dialog.getByRole('textbox', { name: 'Nom de l’article' })
  expect(document.activeElement).toBe(name)

  const quantity = dialog.getByRole('textbox', { name: 'Quantité en stock' })
  await user.clear(quantity)
  await user.type(quantity, '1.5')
  await user.type(
    dialog.getByRole('textbox', { name: 'Seuil de stock bas' }),
    '-2',
  )
  await user.click(dialog.getByRole('button', { name: 'Ajouter l’article' }))
  expect(dialog.getByText('Saisis un nom pour cet article.')).toBeTruthy()
  expect(
    dialog.getAllByText('Saisis un nombre entier entre 0 et 1 000 000.'),
  ).toHaveLength(2)
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(0)

  await user.type(name, 'Panne')
  await user.clear(quantity)
  await user.type(quantity, '40')
  await user.clear(dialog.getByRole('textbox', { name: 'Seuil de stock bas' }))
  await user.click(dialog.getByRole('button', { name: 'Ajouter l’article' }))
  expect(await dialog.findByText('Une erreur est survenue.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Réessayer' }))
  await waitFor(() =>
    expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(2),
  )

  await user.clear(name)
  await user.type(name, 'Vis M3')
  await user.selectOptions(
    dialog.getByRole('combobox', { name: 'Unité' }),
    'PIECE',
  )
  await user.selectOptions(
    dialog.getByRole('combobox', { name: 'Catégorie' }),
    'HARDWARE',
  )
  await user.type(dialog.getByRole('textbox', { name: 'Emplacement' }), 'B-04')
  await user.click(dialog.getByRole('button', { name: 'Ajouter l’article' }))
  expect(await screen.findByText('Vis M3 ajouté à l’inventaire.')).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(
    api.calls.filter(({ method }) => method === 'POST').at(-1)?.body,
  ).toEqual({
    name: 'Vis M3',
    category: 'HARDWARE',
    unit: 'PIECE',
    quantity: 40,
    lowStockThreshold: null,
    location: 'B-04',
    note: '',
  })
})

it('shows the newer values when another profile edited the item first', async () => {
  const user = userEvent.setup()
  const original = item(1, { name: 'Vis M3', lowStockThreshold: 10 })
  const newer = { ...original, name: 'Vis M3 inox', version: 2 }
  const api = mockApi({
    'GET /inventory': page(original),
    [`PATCH /inventory/${uuid(1)}`]: ({ body }) =>
      (body as { version: number }).version === 1
        ? { status: 409, body: { error: { code: 'CONFLICT' }, current: newer } }
        : { body: { ...newer, note: 'Boîte rouge', version: 3 } },
  })
  await renderPage()
  await user.click(
    (await card('Vis M3')).getByRole('button', { name: 'Modifier Vis M3' }),
  )
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Modifier l’article' }),
  )
  expect(
    dialog.queryByRole('textbox', { name: 'Quantité en stock' }),
  ).toBeNull()
  const threshold = dialog.getByRole('textbox', { name: 'Seuil de stock bas' })
  expect((threshold as HTMLInputElement).value).toBe('10')
  // The unit is fixed once the item exists, and the field says why.
  const unit = dialog.getByRole('combobox', { name: 'Unité' })
  expect((unit as HTMLSelectElement).disabled).toBe(true)
  expect(unit.getAttribute('aria-describedby')).toBeTruthy()
  expect(
    document.getElementById(unit.getAttribute('aria-describedby')!)
      ?.textContent,
  ).toMatch(/L’unité ne change plus après la création/)
  await user.type(dialog.getByRole('textbox', { name: 'Note' }), 'Boîte rouge')
  await user.click(dialog.getByRole('button', { name: 'Enregistrer' }))

  expect((await dialog.findByRole('alert')).textContent).toMatch(
    /Un autre profil a modifié cet article/,
  )
  expect(
    (
      dialog.getByRole('textbox', {
        name: 'Nom de l’article',
      }) as HTMLInputElement
    ).value,
  ).toBe('Vis M3 inox')
  expect(
    (dialog.getByRole('textbox', { name: 'Note' }) as HTMLInputElement).value,
  ).toBe('')

  await user.type(dialog.getByRole('textbox', { name: 'Note' }), 'Boîte rouge')
  await user.click(dialog.getByRole('button', { name: 'Enregistrer' }))
  expect(await screen.findByText('Vis M3 inox modifié.')).toBeTruthy()
  const patches = api.calls.filter(({ method }) => method === 'PATCH')
  expect(patches.map(({ body }) => body)).toEqual([
    {
      name: 'Vis M3',
      category: 'HARDWARE',
      lowStockThreshold: 10,
      location: '',
      note: 'Boîte rouge',
      version: 1,
    },
    {
      name: 'Vis M3 inox',
      category: 'HARDWARE',
      lowStockThreshold: 10,
      location: '',
      note: 'Boîte rouge',
      version: 2,
    },
  ])
})

it('adjusts the stock, refuses a negative result and replays after a conflict', async () => {
  const user = userEvent.setup()
  const screws = item(1, { name: 'Vis M3', quantity: 3, version: 2 })
  const replies: unknown[] = [
    apiError('INSUFFICIENT_STOCK', 400, { quantity: 3 }),
    {
      status: 409,
      body: {
        error: { code: 'CONFLICT' },
        current: { ...screws, quantity: 10, version: 3 },
      },
    },
    {
      status: 201,
      body: {
        item: { ...screws, quantity: 8, version: 4 },
        adjustment: {
          id: uuid(50),
          delta: -2,
          quantityAfter: 8,
          reason: 'LOSS',
          note: 'Tombées',
          createdAt: at,
          author: 'Louve',
        },
      },
    },
  ]
  const api = mockApi({
    'GET /inventory': page(screws),
    [`POST /inventory/${uuid(1)}/adjustments`]: () =>
      replies.shift() as { status: number; body: unknown },
  })
  await renderPage()
  const opener = (await card('Vis M3')).getByRole('button', {
    name: 'Ajuster le stock de Vis M3',
  })
  await user.click(opener)
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Ajuster le stock de Vis M3' }),
  )
  expect(dialog.getByText('En stock : 3 pièces')).toBeTruthy()
  expect(dialog.getByText('Nouvelle quantité : 4 pièces')).toBeTruthy()
  expect(
    (dialog.getByRole('combobox', { name: 'Motif' }) as HTMLSelectElement)
      .value,
  ).toBe('PURCHASE')

  await user.click(dialog.getByRole('button', { name: '− Retirer' }))
  expect(
    (dialog.getByRole('combobox', { name: 'Motif' }) as HTMLSelectElement)
      .value,
  ).toBe('USE')
  const amount = dialog.getByRole('textbox', { name: 'Quantité' })
  await user.clear(amount)
  await user.type(amount, '5')
  expect(
    dialog.getByText(
      'Il n’en reste que 3 pièces : impossible d’en retirer autant.',
    ),
  ).toBeTruthy()
  const confirm = dialog.getByRole('button', { name: 'Valider l’ajustement' })
  expect((confirm as HTMLButtonElement).disabled).toBe(true)
  fireEvent.submit(amount.closest('form')!)
  await user.clear(amount)
  expect(
    dialog.getByText('Saisis un nombre entier entre 0 et 1 000 000.'),
  ).toBeTruthy()
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(0)

  await user.type(amount, '2')
  expect(dialog.getByText('Nouvelle quantité : 1 pièce')).toBeTruthy()
  await user.selectOptions(
    dialog.getByRole('combobox', { name: 'Motif' }),
    'LOSS',
  )
  await user.type(dialog.getByRole('textbox', { name: 'Note' }), 'Tombées')
  // Same entry, sent three times: refused by the API, stale, then accepted.
  await user.click(confirm)
  expect(
    await dialog.findByText(
      'Le stock ne peut pas devenir négatif : il reste 3.',
    ),
  ).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Réessayer' }))
  expect((await dialog.findByRole('alert')).textContent).toBe(
    'Le stock a changé pendant ta saisie : il est maintenant de 10 pièces. Vérifie la nouvelle quantité puis valide à nouveau.',
  )
  expect(dialog.getByText('En stock : 10 pièces')).toBeTruthy()
  expect(dialog.getByText('Nouvelle quantité : 8 pièces')).toBeTruthy()
  await user.click(confirm)

  expect(
    await screen.findByText('Stock de Vis M3 mis à jour : 8 pièces.'),
  ).toBeTruthy()
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([
    { version: 2, delta: -2, reason: 'LOSS', note: 'Tombées' },
    { version: 2, delta: -2, reason: 'LOSS', note: 'Tombées' },
    { version: 3, delta: -2, reason: 'LOSS', note: 'Tombées' },
  ])
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

it('keeps the direction when the same toggle is pressed again and cancels', async () => {
  const user = userEvent.setup()
  mockApi({ 'GET /inventory': page(item(1)) })
  await renderPage()
  await user.click(
    (await card('Article 1')).getByRole('button', {
      name: 'Ajuster le stock de Article 1',
    }),
  )
  const dialog = within(await screen.findByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: '+ Ajouter' }))
  expect(
    dialog
      .getByRole('button', { name: '+ Ajouter' })
      .getAttribute('aria-pressed'),
  ).toBe('true')
  await user.click(dialog.getByRole('button', { name: 'Annuler' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('lists the history, newest first, with the deleted authors', async () => {
  const user = userEvent.setup()
  const spool = item(1, { name: 'PETG', unit: 'GRAM' })
  let emptyCalls = 0
  const entry = (suffix: number, overrides: object) => ({
    id: uuid(suffix),
    delta: 750,
    quantityAfter: 750,
    reason: 'CORRECTION',
    note: null,
    createdAt: at,
    author: 'Papa',
    ...overrides,
  })
  mockApi({
    'GET /inventory': page(spool, item(2)),
    [`GET /inventory/${uuid(1)}/adjustments`]: ({ url }) =>
      url.searchParams.get('page') === '1'
        ? {
            body: {
              entries: [
                entry(11, {
                  delta: -50,
                  quantityAfter: 700,
                  reason: 'USE',
                  note: 'Support moteur',
                  author: null,
                }),
              ],
              hasMore: true,
            },
          }
        : { body: { entries: [entry(10, {})], hasMore: false } },
    [`GET /inventory/${uuid(2)}/adjustments`]: () =>
      ++emptyCalls === 1
        ? apiError('INTERNAL_ERROR', 500)
        : { body: { entries: [], hasMore: false } },
  })
  await renderPage()
  await user.click(
    (await card('PETG')).getByRole('button', { name: 'Historique de PETG' }),
  )
  const dialog = within(
    await screen.findByRole('dialog', { name: 'Historique de PETG' }),
  )
  expect(await dialog.findByText('−50 g · Utilisation')).toBeTruthy()
  expect(dialog.getByText('Stock après : 700 g')).toBeTruthy()
  expect(dialog.getByText(/^Par Profil supprimé · /)).toBeTruthy()
  expect(dialog.getByText('Support moteur')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Page suivante' }))
  expect(
    await dialog.findByText('+750 g · Correction après comptage'),
  ).toBeTruthy()
  expect(dialog.getByText(/^Par Papa · /)).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Fermer' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await user.click(
    (await card('Article 2')).getByRole('button', {
      name: 'Historique de Article 2',
    }),
  )
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText('Aucun mouvement enregistré pour cet article.'),
  ).toBeTruthy()
})

it('deletes an item after confirmation and moves the focus to the title', async () => {
  const user = userEvent.setup()
  let deleted = false
  let attempts = 0
  const removal = deferred<void>()
  const api = mockApi({
    'GET /inventory': () =>
      deleted ? page() : page(item(1, { name: 'Pince' })),
    [`DELETE /inventory/${uuid(1)}`]: async () => {
      if (++attempts === 1) return apiError('NETWORK_ERROR', 503)
      // Another profile adjusted the item meanwhile.
      if (attempts === 2)
        return {
          status: 409,
          body: {
            error: { code: 'CONFLICT' },
            current: item(1, { name: 'Pince', quantity: 5, version: 2 }),
          },
        }
      await removal.promise
      deleted = true
      return { status: 204 }
    },
  })
  await renderPage()
  const remove = (await card('Pince')).getByRole('button', {
    name: 'Supprimer Pince',
  })
  await user.click(remove)
  let dialog = within(
    await screen.findByRole('dialog', { name: 'Supprimer Pince ?' }),
  )
  expect(dialog.getByText(/tout son historique seront supprimés/)).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Annuler' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

  await user.click(remove)
  dialog = within(await screen.findByRole('dialog'))
  await user.click(dialog.getByRole('button', { name: 'Supprimer l’article' }))
  expect(await dialog.findByText('Impossible de joindre l’API.')).toBeTruthy()
  await user.click(dialog.getByRole('button', { name: 'Réessayer' }))
  expect((await dialog.findByRole('alert')).textContent).toBe(
    'Un autre profil vient de modifier cet article : il en reste maintenant 5 pièces. Vérifie-le, puis confirme à nouveau la suppression.',
  )
  await user.click(dialog.getByRole('button', { name: 'Supprimer l’article' }))
  expect(
    await dialog.findByRole('button', { name: 'Suppression…' }),
  ).toBeTruthy()
  removal.resolve()

  expect(
    await screen.findByText('Pince supprimé avec son historique.'),
  ).toBeTruthy()
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole('heading', {
        name: 'Inventaire de l’atelier',
        level: 1,
      }),
    ),
  )
  expect(await screen.findByText('L’inventaire est vide.')).toBeTruthy()
  expect(
    api.calls
      .filter(({ method }) => method === 'DELETE')
      .map(({ url }) => url.search),
  ).toEqual(['?version=1', '?version=1', '?version=2'])
  // The notice can be dismissed.
  await user.click(screen.getByRole('button', { name: /Close|Fermer/ }))
  expect(screen.queryByText('Pince supprimé avec son historique.')).toBeNull()
})

it('explains that an item used by project materials cannot be deleted', async () => {
  const api = mockApi({
    'GET /inventory': page(item(1, { name: 'Servo' })),
    [`DELETE /inventory/${uuid(1)}`]: apiError('ITEM_IN_USE', 409, {
      count: 2,
    }),
  })
  await renderPage()
  await userEvent.click(
    (await card('Servo')).getByRole('button', { name: 'Supprimer Servo' }),
  )
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(
    dialog.getByRole('button', { name: 'Supprimer l’article' }),
  )
  expect(
    await dialog.findByText(
      'Cet article figure dans le matériel de 2 projets. Retire-le de ce matériel avant de le supprimer.',
    ),
  ).toBeTruthy()
  // Not a version conflict: no newer state to confirm again.
  expect(dialog.queryByText(/Un autre profil/)).toBeNull()
  expect(api.calls.filter(({ method }) => method === 'DELETE')).toHaveLength(1)
})

it('opens on the search of a link from the project materials', async () => {
  const api = mockApi({
    'GET /inventory': page(item(1, { name: 'Servo SG90' })),
  })
  await renderWithProviders(<InventoryPage userId={learner.id} />, {
    route: '/workshop/inventory?search=Servo%20SG90',
  })

  expect(await card('Servo SG90')).toBeTruthy()
  expect(
    screen.getByRole('searchbox', { name: 'Rechercher par nom' }),
  ).toHaveProperty('value', 'Servo SG90')
  // The linked search is read at once, without waiting for typing.
  expect(api.calls.map(({ url }) => url.searchParams.get('search'))).toEqual([
    'Servo SG90',
  ])
})

it('bounds a linked search to the length the API accepts', async () => {
  const api = mockApi({ 'GET /inventory': page() })
  await renderWithProviders(<InventoryPage userId={learner.id} />, {
    route: `/workshop/inventory?search=${'a'.repeat(150)}`,
  })
  await screen.findByText('Aucun article ne correspond à ces filtres.')
  expect(api.calls.map(({ url }) => url.searchParams.get('search'))).toEqual([
    'a'.repeat(100),
  ])
})

it('marks the item selector of the materials stale after a write', async () => {
  mockApi({
    'GET /inventory': page(item(1, { name: 'Pince' })),
    [`DELETE /inventory/${uuid(1)}`]: { status: 204 },
  })
  const { client } = await renderPage()
  const pickerKey = ['inventory-picker', learner.id, '']
  client.setQueryData(pickerKey, page(item(1, { name: 'Pince' })).body)
  await userEvent.click(
    (await card('Pince')).getByRole('button', { name: 'Supprimer Pince' }),
  )
  await userEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Supprimer l’article',
    }),
  )
  await waitFor(() =>
    expect(client.getQueryState(pickerKey)?.isInvalidated).toBe(true),
  )
})

it('goes back one page when the last item of a later page is deleted', async () => {
  const user = userEvent.setup()
  let deleted = false
  mockApi({
    'GET /inventory': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? { body: { entries: [item(1)], hasMore: true } }
        : deleted
          ? page()
          : page(item(2)),
    [`DELETE /inventory/${uuid(2)}`]: () => {
      deleted = true
      return { status: 204 }
    },
  })
  await renderPage()
  await card('Article 1')
  await user.click(screen.getByRole('button', { name: 'Page suivante' }))
  await user.click(
    (await card('Article 2')).getByRole('button', {
      name: 'Supprimer Article 2',
    }),
  )
  await user.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Supprimer l’article',
    }),
  )
  expect(
    await screen.findByRole('heading', { name: 'Article 1', level: 2 }),
  ).toBeTruthy()
  expect(screen.queryByText('L’inventaire est vide.')).toBeNull()
  expect(screen.getByText('Page 1')).toBeTruthy()
})

it('shows page 2 again once an item is added after emptying it', async () => {
  const user = userEvent.setup()
  // Page 2 holds item 2, then nothing after its deletion, then item 3.
  let second: InventoryItem[] = [item(2)]
  mockApi({
    'GET /inventory': ({ url }) =>
      url.searchParams.get('page') === '1'
        ? { body: { entries: [item(1)], hasMore: second.length > 0 } }
        : page(...second),
    [`DELETE /inventory/${uuid(2)}`]: () => {
      second = []
      return { status: 204 }
    },
    'POST /inventory': () => {
      second = [item(3)]
      return { status: 201, body: item(3) }
    },
  })
  await renderPage()
  await card('Article 1')
  await user.click(screen.getByRole('button', { name: 'Page suivante' }))
  await user.click(
    (await card('Article 2')).getByRole('button', {
      name: 'Supprimer Article 2',
    }),
  )
  await user.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Supprimer l’article',
    }),
  )
  await card('Article 1')

  await user.click(screen.getByRole('button', { name: 'Nouvel article' }))
  const dialog = within(await screen.findByRole('dialog'))
  await user.type(
    dialog.getByRole('textbox', { name: 'Nom de l’article' }),
    'Article 3',
  )
  await user.click(dialog.getByRole('button', { name: 'Ajouter l’article' }))
  await user.click(await screen.findByRole('button', { name: 'Page suivante' }))
  // The cached empty page 2 must not send the person back to page 1.
  await card('Article 3')
  expect(screen.getByText('Page 2')).toBeTruthy()
  await new Promise((resolve) => setTimeout(resolve, 100))
  expect(screen.getByText('Page 2')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Article 1' })).toBeNull()
})
