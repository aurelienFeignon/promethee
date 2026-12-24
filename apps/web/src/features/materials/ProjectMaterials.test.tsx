// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { InventoryItem, ProjectMaterial } from '@promethee/api-client'
import { ProjectMaterials } from './ProjectMaterials'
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
const projectId = uuid(900)
const billPath = `/projects/${projectId}/materials`

function item(suffix: number, overrides: Partial<InventoryItem> = {}) {
  return {
    id: uuid(suffix),
    name: `Article ${suffix}`,
    category: 'ELECTRONICS',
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

function line(
  suffix: number,
  overrides: Partial<ProjectMaterial> = {},
): ProjectMaterial {
  return {
    id: uuid(100 + suffix),
    item: item(suffix),
    quantity: 1,
    note: null,
    version: 1,
    status: 'ok',
    shortage: 0,
    ...overrides,
  }
}

const servos = line(1, {
  item: item(1, { name: 'Servo SG90', quantity: 3, lowStockThreshold: 1 }),
  quantity: 5,
  status: 'short',
  shortage: 2,
  note: 'Bras et pince',
})
const pla = line(2, {
  item: item(2, {
    name: 'PLA blanc',
    category: 'FILAMENT',
    unit: 'GRAM',
    quantity: 500,
    lowStockThreshold: 200,
  }),
  quantity: 300,
  status: 'low',
})
const wheel = line(3, { item: item(3, { name: 'Roue' }), quantity: 2 })

const bill = (...entries: ProjectMaterial[]) => ({ body: { entries } })
const inventory = (...entries: InventoryItem[]) => ({
  body: { entries, hasMore: false },
})

function renderSection(language: 'fr' | 'en' = 'fr') {
  return renderWithProviders(
    <ProjectMaterials
      userId={learner.id}
      projectId={projectId}
      projectTitle="Robot suiveur"
    />,
    { language },
  )
}

const lineOf = async (name: string) =>
  within(
    (await screen.findByRole('heading', { name, level: 3 })).closest('li')!,
  )
const statuses = () =>
  screen.getAllByRole('status').map(({ textContent }) => textContent)

it('announces loading, then the empty bill and an empty inventory', async () => {
  const reply = deferred<{ body: unknown }>()
  const api = mockApi({
    [`GET ${billPath}`]: () => reply.promise,
    'GET /inventory': inventory(),
  })
  await renderSection()

  expect(statuses()).toContain('Chargement du matériel…')
  expect(
    screen.getByRole('button', { name: 'Consommer pour ce projet' }),
  ).toHaveProperty('disabled', true)
  reply.resolve(bill())
  expect(
    await screen.findByText('Aucun matériel prévu pour ce projet.'),
  ).toBeTruthy()
  // The inventory is read once the selector is used.
  expect(api.calls.map(({ path }) => path)).toEqual([billPath])
  await userEvent.click(
    screen.getByRole('combobox', { name: /Article de l’inventaire/ }),
  )
  expect(
    (
      await screen.findByRole('link', {
        name: 'Ajouter des articles à l’inventaire',
      })
    ).getAttribute('href'),
  ).toBe('/workshop/inventory')
})

it('reports a loading error and retries', async () => {
  let attempt = 0
  mockApi({
    [`GET ${billPath}`]: () =>
      ++attempt === 1 ? apiError('INTERNAL_ERROR') : bill(wheel),
    'GET /inventory': inventory(),
  })
  await renderSection()

  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await lineOf('Roue')).toBeTruthy()
})

it('tells the status of each line in words and the total shortage', async () => {
  mockApi({
    [`GET ${billPath}`]: bill(servos, pla, wheel),
    'GET /inventory': inventory(),
  })
  await renderSection()

  const short = await lineOf('Servo SG90')
  expect(short.getByText('Manque 2 pièces')).toBeTruthy()
  expect(short.getByText('Prévu : 5 pièces')).toBeTruthy()
  expect(short.getByText('En stock : 3 pièces')).toBeTruthy()
  expect(short.queryByText(/Il en restera/)).toBeNull()
  expect(short.getByText('Bras et pince')).toBeTruthy()
  expect(
    short
      .getByRole('link', { name: 'Voir Servo SG90 dans l’inventaire' })
      .getAttribute('href'),
  ).toBe('/workshop/inventory?search=Servo+SG90')

  const low = await lineOf('PLA blanc')
  expect(low.getByText('Stock bas après usage')).toBeTruthy()
  expect(low.getByText('Il en restera 200 g.')).toBeTruthy()
  expect((await lineOf('Roue')).getByText('En stock')).toBeTruthy()
  expect(statuses()).toContain(
    '3 articles prévus · 1 article manque : Servo SG90 (il manque 2 pièces).',
  )
})

it('reads in English, and says when the stock covers everything', async () => {
  mockApi({
    [`GET ${billPath}`]: bill(
      {
        ...servos,
        item: { ...servos.item, quantity: 9 },
        status: 'ok',
        shortage: 0,
      },
      wheel,
    ),
    'GET /inventory': inventory(item(4)),
  })
  await renderSection('en')

  expect(
    (await lineOf('Servo SG90')).getByText('4 pieces will be left.'),
  ).toBeTruthy()
  expect(statuses()).toContain(
    '2 items planned · The stock covers every planned item.',
  )
  expect(
    screen.getByRole('button', { name: 'Use for this project' }),
  ).toBeTruthy()
  expect(screen.getByRole('combobox', { name: /Inventory item/ })).toBeTruthy()
})

it('searches the inventory and adds the chosen item', async () => {
  let listed = bill(wheel)
  const api = mockApi({
    [`GET ${billPath}`]: () => listed,
    'GET /inventory': ({ url }) =>
      url.searchParams.get('search') === 'serv'
        ? inventory(servos.item, wheel.item)
        : inventory(wheel.item, pla.item),
    [`POST ${billPath}`]: () => {
      listed = bill(wheel, servos)
      return { status: 201, body: servos }
    },
  })
  await renderSection()
  await lineOf('Roue')
  const picker = screen.getByRole('combobox', {
    name: /Article de l’inventaire/,
  })

  // Nothing chosen and a wrong quantity are both reported on their field.
  await userEvent.clear(
    screen.getByRole('textbox', { name: /Quantité prévue/ }),
  )
  await userEvent.type(
    screen.getByRole('textbox', { name: /Quantité prévue/ }),
    '0',
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  expect(screen.getByText('Choisis un article de l’inventaire.')).toBeTruthy()
  expect(
    screen.getByText('Saisis un nombre entier entre 1 et 1 000 000.'),
  ).toBeTruthy()
  expect(api.calls.some(({ method }) => method === 'POST')).toBe(false)

  await userEvent.type(picker, 'serv')
  // The items already listed are not offered.
  const option = await screen.findByRole('option', {
    name: 'Servo SG90 · 3 pièces en stock',
  })
  expect(screen.queryByRole('option', { name: /Roue/ })).toBeNull()
  await userEvent.click(option)
  const amount = screen.getByRole('textbox', { name: /Quantité prévue/ })
  await userEvent.clear(amount)
  await userEvent.type(amount, '5')
  expect(screen.getByText('Unité : Pièces.')).toBeTruthy()
  await userEvent.type(screen.getByRole('textbox', { name: 'Note' }), 'Bras')
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )

  expect(
    await screen.findByText('Servo SG90 ajouté au matériel du projet.'),
  ).toBeTruthy()
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    itemId: servos.item.id,
    quantity: 5,
    note: 'Bras',
  })
  expect(await lineOf('Servo SG90')).toBeTruthy()
  // The line comes from the response: the bill is not read again.
  expect(
    api.calls.filter(
      ({ method, path }) => method === 'GET' && path === billPath,
    ),
  ).toHaveLength(1)
  expect(picker).toHaveProperty('value', '')
  expect(
    screen.getByRole('textbox', { name: /Quantité prévue/ }),
  ).toHaveProperty('value', '1')
})

it('explains an item listed meanwhile and other addition errors', async () => {
  let attempt = 0
  mockApi({
    [`GET ${billPath}`]: bill(),
    'GET /inventory': inventory(servos.item),
    [`POST ${billPath}`]: () =>
      ++attempt === 1
        ? {
            status: 409,
            body: { error: { code: 'CONFLICT' }, current: servos },
          }
        : apiError('MATERIAL_LIMIT', 409, { limit: 100 }),
  })
  await renderSection()
  await screen.findByText('Aucun matériel prévu pour ce projet.')

  await userEvent.click(
    screen.getByRole('combobox', { name: /Article de l’inventaire/ }),
  )
  await userEvent.click(
    await screen.findByRole('option', { name: /Servo SG90/ }),
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  expect((await screen.findByRole('alert')).textContent).toBe(
    'Servo SG90 figure déjà dans le matériel de ce projet. Modifie sa ligne pour changer la quantité.',
  )
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  expect(
    await screen.findByText(
      'Ce projet prévoit déjà 100 articles. Retire une ligne avant d’en ajouter une autre.',
    ),
  ).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await waitFor(() => expect(attempt).toBe(3))
})

it('reports an inventory search error and retries it', async () => {
  let attempt = 0
  mockApi({
    [`GET ${billPath}`]: bill(wheel),
    'GET /inventory': () =>
      ++attempt === 1 ? apiError('NETWORK_ERROR', 503) : inventory(servos.item),
  })
  await renderSection()
  const picker = await screen.findByRole('combobox', {
    name: /Article de l’inventaire/,
  })
  await userEvent.click(picker)

  expect(await screen.findByText('Impossible de joindre l’API.')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  await userEvent.click(
    screen.getByRole('combobox', { name: /Article de l’inventaire/ }),
  )
  expect(await screen.findByRole('option', { name: /Servo SG90/ })).toBeTruthy()
})

it('edits a line and shows the newer values after a conflict', async () => {
  const newer = { ...wheel, quantity: 4, note: 'Avant', version: 2 }
  const saved = { ...newer, quantity: 6, version: 3 }
  let attempt = 0
  const api = mockApi({
    [`GET ${billPath}`]: bill(wheel),
    'GET /inventory': inventory(),
    [`PATCH ${billPath}/${wheel.id}`]: () =>
      ++attempt === 1
        ? { status: 409, body: { error: { code: 'CONFLICT' }, current: newer } }
        : { body: saved },
  })
  await renderSection()
  const edit = (await lineOf('Roue')).getByRole('button', {
    name: 'Modifier la ligne de Roue',
  })
  await userEvent.click(edit)
  const dialog = within(await screen.findByRole('dialog'))
  const amount = dialog.getByRole('textbox', { name: /Quantité prévue/ })
  await userEvent.clear(amount)
  expect(
    dialog.getByText('Saisis un nombre entier entre 1 et 1 000 000.'),
  ).toBeTruthy()
  expect(dialog.getByRole('button', { name: 'Enregistrer' })).toHaveProperty(
    'disabled',
    true,
  )
  await userEvent.type(amount, '3')
  await userEvent.click(dialog.getByRole('button', { name: 'Enregistrer' }))

  expect((await dialog.findByRole('alert')).textContent).toMatch(
    /Un autre profil a modifié cette ligne/,
  )
  expect(amount).toHaveProperty('value', '4')
  expect(dialog.getByRole('textbox', { name: 'Note' })).toHaveProperty(
    'value',
    'Avant',
  )
  await userEvent.clear(amount)
  await userEvent.type(amount, '6')
  const note = dialog.getByRole('textbox', { name: 'Note' })
  await userEvent.clear(note)
  await userEvent.type(note, 'Arrière')
  await userEvent.click(dialog.getByRole('button', { name: 'Enregistrer' }))

  expect(await screen.findByText('Ligne de Roue enregistrée.')).toBeTruthy()
  expect(
    api.calls
      .filter(({ method }) => method === 'PATCH')
      .map(({ body }) => body),
  ).toEqual([
    { version: 1, quantity: 3, note: '' },
    { version: 2, quantity: 6, note: 'Arrière' },
  ])
  await waitFor(() => expect(document.activeElement).toBe(edit))
})

it('reports an edit error and closes without saving', async () => {
  mockApi({
    [`GET ${billPath}`]: bill(wheel),
    'GET /inventory': inventory(),
    [`PATCH ${billPath}/${wheel.id}`]: apiError('NOT_FOUND', 404),
  })
  await renderSection()
  await userEvent.click(
    (await lineOf('Roue')).getByRole('button', {
      name: 'Modifier la ligne de Roue',
    }),
  )
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getByRole('button', { name: 'Enregistrer' }))
  expect(await dialog.findByText('La ressource est introuvable.')).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Réessayer' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Annuler' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('removes a line, focuses the title, and explains a conflict', async () => {
  let attempt = 0
  let listed = bill(wheel, pla)
  const api = mockApi({
    [`GET ${billPath}`]: () => listed,
    'GET /inventory': inventory(),
    [`DELETE ${billPath}/${wheel.id}`]: () =>
      ++attempt === 1
        ? {
            status: 409,
            body: {
              error: { code: 'CONFLICT' },
              current: { ...wheel, version: 2 },
            },
          }
        : attempt === 2
          ? apiError('INTERNAL_ERROR')
          : { status: 204 },
  })
  await renderSection()
  const remove = () =>
    userEvent.click(
      screen.getByRole('button', { name: 'Retirer Roue du matériel' }),
    )
  await lineOf('Roue')

  await remove()
  expect(
    await screen.findByText(
      'Un autre profil a modifié la ligne de Roue entre-temps. Vérifie-la, puis retire-la à nouveau si besoin.',
    ),
  ).toBeTruthy()
  await remove()
  expect(await screen.findByText('Une erreur est survenue.')).toBeTruthy()
  listed = bill(pla)
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(
    await screen.findByText(
      'Roue retiré du matériel. L’article reste dans l’inventaire.',
    ),
  ).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Matériel', level: 2 }),
  )
  expect(
    api.calls
      .filter(({ method }) => method === 'DELETE')
      .map(({ url }) => url.search),
  ).toEqual(['?version=1', '?version=1', '?version=1'])
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: 'Roue' })).toBeNull(),
  )
})

it('consumes the chosen lines after confirmation and focuses the title', async () => {
  const covered = { ...pla, status: 'ok' as const }
  const api = mockApi({
    [`GET ${billPath}`]: bill(servos, covered, wheel),
    'GET /inventory': inventory(),
    [`POST ${billPath}/consumption`]: { status: 201, body: bill(servos).body },
  })
  await renderSection()
  await lineOf('Servo SG90')
  const open = screen.getByRole('button', { name: 'Consommer pour ce projet' })

  // Cancelling gives the focus back to the action.
  await userEvent.click(open)
  await userEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Annuler',
    }),
  )
  await waitFor(() => expect(document.activeElement).toBe(open))

  await userEvent.click(open)
  const dialog = within(await screen.findByRole('dialog'))
  expect(
    dialog.getByRole('heading', {
      name: 'Consommer le matériel de Robot suiveur',
    }),
  ).toBeTruthy()
  // A short line cannot be chosen, and says why.
  const short = dialog.getByRole('checkbox', {
    name: /Servo SG90 : utiliser 5 pièces/,
  })
  expect(short).toHaveProperty('disabled', true)
  expect(short).toHaveProperty('checked', false)
  expect(
    dialog.getByText(
      'Il manque 2 pièces : complète le stock avant de le consommer.',
    ),
  ).toBeTruthy()
  expect(dialog.getByText('Stock : 500 g → 200 g')).toBeTruthy()
  expect(dialog.getByRole('status').textContent).toBe(
    'Le stock de 2 articles va diminuer.',
  )
  await userEvent.click(dialog.getByRole('checkbox', { name: /Roue/ }))
  expect(dialog.getByRole('status').textContent).toBe(
    'Le stock de 1 article va diminuer.',
  )
  await userEvent.click(dialog.getByRole('checkbox', { name: /PLA blanc/ }))
  expect(
    dialog.getByRole('button', { name: 'Confirmer la consommation' }),
  ).toHaveProperty('disabled', true)
  await userEvent.click(dialog.getByRole('checkbox', { name: /PLA blanc/ }))
  await userEvent.click(
    dialog.getByRole('button', { name: 'Confirmer la consommation' }),
  )

  expect(
    await screen.findByText(
      'Stock de 1 article mis à jour. L’historique de l’inventaire indique le projet.',
    ),
  ).toBeTruthy()
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Matériel', level: 2 }),
  )
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    materials: [{ id: pla.id, version: 1, itemVersion: 1 }],
  })
  // The bill comes from the response; only the inventory is stale.
  expect(
    api.calls.filter(
      ({ method, path }) => method === 'GET' && path === billPath,
    ),
  ).toHaveLength(1)
  // The notice stays until it is dismissed.
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByText(/Stock de 1 article mis à jour/)).toBeNull()
})

it('shows the current bill after a conflict, then the shortages of a refusal', async () => {
  const fresh = {
    ...wheel,
    item: { ...wheel.item, quantity: 2, version: 2 },
  }
  let attempt = 0
  const api = mockApi({
    [`GET ${billPath}`]: bill(wheel, { ...pla, status: 'ok' }),
    'GET /inventory': inventory(),
    [`POST ${billPath}/consumption`]: () => {
      attempt++
      if (attempt === 1)
        return {
          status: 409,
          body: {
            error: { code: 'CONFLICT' },
            current: bill(fresh, { ...pla, status: 'ok' }).body,
          },
        }
      if (attempt === 2)
        return {
          status: 400,
          body: {
            error: { code: 'INSUFFICIENT_STOCK', params: { count: 1 } },
            shortages: [
              {
                materialId: pla.id,
                itemId: pla.item.id,
                name: 'PLA blanc',
                unit: 'GRAM',
                required: 300,
                available: 100,
                shortage: 200,
              },
            ],
          },
        }
      if (attempt === 3) return apiError('INTERNAL_ERROR')
      return { status: 201, body: bill(fresh).body }
    },
  })
  await renderSection()
  await lineOf('Roue')
  await userEvent.click(
    screen.getByRole('button', { name: 'Consommer pour ce projet' }),
  )
  const dialog = within(await screen.findByRole('dialog'))
  const confirm = () =>
    userEvent.click(
      dialog.getByRole('button', { name: 'Confirmer la consommation' }),
    )

  await confirm()
  expect((await dialog.findByRole('alert')).textContent).toMatch(
    /Le stock ou le matériel a changé/,
  )
  expect(dialog.getByText('Stock : 2 pièces → 0 pièce')).toBeTruthy()

  await confirm()
  const refusal = await dialog.findByText(
    'Rien n’a été consommé : le stock ne couvre pas cet article.',
  )
  expect(refusal.closest('[role="alert"]')?.textContent).toContain(
    'PLA blanc : 100 g en stock pour 300 g prévus',
  )
  const refused = dialog.getByRole('checkbox', { name: /PLA blanc/ })
  expect(refused).toHaveProperty('disabled', true)
  expect(
    dialog.getByText(
      'Il manque 200 g : complète le stock avant de le consommer.',
    ),
  ).toBeTruthy()
  expect(dialog.getByRole('status').textContent).toBe(
    'Le stock de 1 article va diminuer.',
  )

  await confirm()
  expect(await dialog.findByText('Une erreur est survenue.')).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findByText(/Stock de 1 article mis à jour/)).toBeTruthy()
  expect(
    api.calls.filter(({ method }) => method === 'POST').map(({ body }) => body),
  ).toEqual([
    {
      materials: [
        { id: wheel.id, version: 1, itemVersion: 1 },
        { id: pla.id, version: 1, itemVersion: 1 },
      ],
    },
    {
      materials: [
        { id: wheel.id, version: 1, itemVersion: 2 },
        { id: pla.id, version: 1, itemVersion: 1 },
      ],
    },
    { materials: [{ id: wheel.id, version: 1, itemVersion: 2 }] },
    { materials: [{ id: wheel.id, version: 1, itemVersion: 2 }] },
  ])
})

it('reads the item selector again after a use and after a missing item', async () => {
  const covered = { ...pla, status: 'ok' as const }
  const gone = item(5, { name: 'Vis M3' })
  const api = mockApi({
    [`GET ${billPath}`]: bill(covered),
    'GET /inventory': inventory(gone),
    [`POST ${billPath}/consumption`]: { status: 201, body: bill(covered).body },
    [`POST ${billPath}`]: apiError('NOT_FOUND', 404),
  })
  const reads = (path: string) =>
    api.calls.filter((call) => call.method === 'GET' && call.path === path)
      .length
  await renderSection()
  await lineOf('PLA blanc')
  const picker = screen.getByRole('combobox', {
    name: /Article de l’inventaire/,
  })
  await userEvent.click(picker)
  await screen.findByRole('option', { name: /Vis M3/ })
  await userEvent.keyboard('{Escape}')
  expect(reads('/inventory')).toBe(1)

  // A use changes the stocks the selector shows.
  await userEvent.click(
    screen.getByRole('button', { name: 'Consommer pour ce projet' }),
  )
  await userEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Confirmer la consommation',
    }),
  )
  await waitFor(() => expect(reads('/inventory')).toBe(2))

  // An item deleted elsewhere: the bill and the selector are read again.
  await userEvent.click(picker)
  await userEvent.click(await screen.findByRole('option', { name: /Vis M3/ }))
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  expect(await screen.findByText('La ressource est introuvable.')).toBeTruthy()
  await waitFor(() => expect(reads('/inventory')).toBe(3))
  expect(reads(billPath)).toBe(2)
})
