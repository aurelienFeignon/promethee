import { ScrollView, View } from 'react-native'
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { App } from './App'
import {
  apiError,
  holdReplies,
  secureStore,
  sentTo,
  server,
  storeSession,
} from './test/api'
import type { Sent } from './test/api'
import { appState, pullToRefresh } from './test/screen'
import {
  conflict,
  id,
  item,
  itAcrossScreens,
  openInventory,
  workshopServer,
} from './test/workshop'
import type { Item } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

const spool = item(20, {
  name: 'PLA noir',
  category: 'FILAMENT',
  unit: 'GRAM',
  quantity: 750,
  lowStockThreshold: 200,
  location: 'Armoire à filament',
})
const screws = item(21, {
  name: 'Vis M3',
  category: 'HARDWARE',
  quantity: 4,
  lowStockThreshold: 10,
  lowStock: true,
  note: 'Tête fraisée',
  version: 2,
})
const spoolPath = `/inventory/${spool.id}`

async function start(items: Item[], overrides: Record<string, unknown> = {}) {
  const served = workshopServer(items, [], overrides)
  await render(<App server={server} retry={false} />)
  await openInventory()
  await screen.findByRole('header', { name: 'PLA noir' })
  return served
}

const inventoryReads = (calls: Sent[]) =>
  calls.filter(({ method, path }) => method === 'GET' && path === '/inventory')
const lastQuery = (calls: Sent[]) =>
  new URL(inventoryReads(calls).at(-1)!.url).searchParams

/** A choice of the filters (first) or of the new item form (last). */
const filterChoice = (name: string) =>
  screen.getAllByRole('radio', { name })[0]!
const formChoice = (name: string) =>
  screen.getAllByRole('radio', { name }).at(-1)!

async function openSpool() {
  await fireEvent.press(
    screen.getByRole('button', { name: 'Voir l’article · PLA noir' }),
  )
  await screen.findByRole('button', { name: 'Ajuster le stock de PLA noir' })
}

itAcrossScreens('lists the stock and filters it as the site', async () => {
  const { calls } = await start([spool, screws])
  expect(
    screen.getByRole('header', { name: 'Inventaire de l’atelier' }),
  ).toBeOnTheScreen()
  expect(screen.getByText('2 articles affichés')).toBeOnTheScreen()
  expect(screen.getByText('En stock : 750 g')).toBeOnTheScreen()
  expect(screen.getByText('Seuil bas : 200 g')).toBeOnTheScreen()
  expect(screen.getByText('Emplacement : Armoire à filament')).toBeOnTheScreen()
  expect(screen.getByText('En stock : 4 pièces')).toBeOnTheScreen()
  expect(screen.getByText('Stock bas')).toBeOnTheScreen()
  expect(screen.getByText('Tête fraisée')).toBeOnTheScreen()

  // The search reaches the API after a pause, trimmed.
  await fireEvent.changeText(
    screen.getByLabelText('Rechercher par nom'),
    '  vis ',
  )
  expect(screen.getByLabelText('Rechercher par nom').props.maxLength).toBe(100)
  expect(await screen.findByText('1 article affiché')).toBeOnTheScreen()
  expect(lastQuery(calls).get('search')).toBe('vis')
  expect(screen.queryByRole('header', { name: 'PLA noir' })).toBeNull()

  // A category, then the low stock: no item matches both.
  await fireEvent.changeText(screen.getByLabelText('Rechercher par nom'), '')
  expect(await screen.findByText('2 articles affichés')).toBeOnTheScreen()
  await fireEvent.press(filterChoice('Filament'))
  expect(await screen.findByText('1 article affiché')).toBeOnTheScreen()
  expect(filterChoice('Filament')).toBeChecked()
  expect(lastQuery(calls).get('category')).toBe('FILAMENT')
  await fireEvent.press(
    screen.getByRole('checkbox', { name: 'Stock bas seulement' }),
  )
  expect(
    await screen.findByText('Aucun article ne correspond à ces filtres.'),
  ).toBeOnTheScreen()
  expect(lastQuery(calls).get('lowStock')).toBe('true')

  await fireEvent.press(
    screen.getByRole('button', { name: 'Effacer les filtres' }),
  )
  expect(await screen.findByText('2 articles affichés')).toBeOnTheScreen()
  expect(filterChoice('Toutes les catégories')).toBeChecked()
  expect(
    screen.getByRole('checkbox', { name: 'Stock bas seulement' }),
  ).not.toBeChecked()
})

itAcrossScreens('pages the stock and leaves an emptied page', async () => {
  const many = Array.from({ length: 51 }, (_, n) =>
    item(100 + n, { name: n === 0 ? 'PLA noir' : `Pièce ${n}` }),
  )
  const { state } = await start(many)
  expect(screen.getByText('50 articles affichés')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Page suivante' }))
  expect(await screen.findByText('Page 2')).toBeOnTheScreen()
  // The previous page stays shown while page 2 loads (keepPreviousData).
  expect(await screen.findByText('1 article affiché')).toBeOnTheScreen()

  // The last item left meanwhile: the empty page goes back one.
  state.items = many.slice(0, 50)
  await pullToRefresh()
  expect(await screen.findByText('50 articles affichés')).toBeOnTheScreen()
  expect(screen.queryByText('Page 2')).toBeNull()
})

itAcrossScreens(
  'tells an empty inventory, and reads it again in the foreground',
  async () => {
    const comeBack = appState()
    const { calls, state } = workshopServer([])
    await render(<App server={server} retry={false} />)
    await openInventory()
    expect(await screen.findByText('L’inventaire est vide.')).toBeOnTheScreen()
    const reads = inventoryReads(calls).length
    state.items = [spool]
    await comeBack()
    expect(
      await screen.findByRole('header', { name: 'PLA noir' }),
    ).toBeOnTheScreen()
    expect(inventoryReads(calls)).toHaveLength(reads + 1)
  },
)

itAcrossScreens('checks a new item, then opens it', async () => {
  jest
    .spyOn(ScrollView.prototype as never, 'getInnerViewRef' as never)
    .mockReturnValue({} as never)
  const scrollTo = jest
    .spyOn(ScrollView.prototype as never, 'scrollTo' as never)
    .mockImplementation((() => {}) as never)
  jest
    .spyOn(View.prototype as never, 'measureLayout' as never)
    .mockImplementation(((
      _relative: unknown,
      onSuccess: (x: number, y: number) => void,
    ) => onSuccess(0, 900)) as never)
  const { calls } = await start([spool])
  // The action at the top leads to the form.
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'Nouvel article' })[0]!,
  )
  expect(scrollTo).toHaveBeenCalledWith({ y: 884 })
  const create = screen.getByRole('button', { name: 'Ajouter l’article' })
  await fireEvent.changeText(screen.getByLabelText('Quantité en stock'), '-1')
  await fireEvent.changeText(
    screen.getByLabelText('Seuil de stock bas'),
    '2000000',
  )
  await fireEvent.press(create)
  expect(screen.getByText('Saisis un nom pour cet article.')).toBeOnTheScreen()
  expect(
    screen.getAllByText('Saisis un nombre entier entre 0 et 1 000 000.'),
  ).toHaveLength(2)
  expect(sentTo(calls, 'POST', '/inventory')).toHaveLength(0)

  await fireEvent.changeText(
    screen.getByLabelText('Nom de l’article'),
    'Servomoteur',
  )
  await fireEvent.press(formChoice('Électronique'))
  await fireEvent.press(formChoice('Mètres'))
  await fireEvent.changeText(screen.getByLabelText('Quantité en stock'), '3')
  await fireEvent.changeText(screen.getByLabelText('Seuil de stock bas'), '')
  await fireEvent.changeText(
    screen.getByLabelText('Emplacement'),
    'Tiroir B-04',
  )
  await fireEvent.changeText(screen.getByLabelText('Note'), 'SG90')
  await fireEvent.press(create)

  expect(
    await screen.findByRole('header', { name: 'Servomoteur' }),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', '/inventory')[0]!.body).toEqual({
    name: 'Servomoteur',
    category: 'ELECTRONICS',
    unit: 'METER',
    quantity: 3,
    lowStockThreshold: null,
    location: 'Tiroir B-04',
    note: 'SG90',
  })
  expect(screen.getByText('En stock : 3 m')).toBeOnTheScreen()

  // Back to the list, the new item is read with the others.
  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  expect(
    await screen.findByRole('header', { name: 'Servomoteur' }),
  ).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'PLA noir' })).toBeOnTheScreen()
})

itAcrossScreens('shows why an item cannot be created', async () => {
  await start([spool], {
    'POST /inventory': apiError('VALIDATION_ERROR', 400),
  })
  await fireEvent.changeText(screen.getByLabelText('Nom de l’article'), 'Fil')
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter l’article' }),
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  expect(screen.getByLabelText('Nom de l’article').props.value).toBe('Fil')
})

itAcrossScreens(
  'adjusts the stock, and shows the newer stock of a conflict',
  async () => {
    let current = { ...spool }
    const { calls } = await start([spool], {
      [`POST ${spoolPath}/adjustments`]: ({ body }: Sent) => {
        const { version, delta, reason, note } = body as {
          version: number
          delta: number
          reason: string
          note: string
        }
        if (version !== current.version) return conflict(current)
        current = {
          ...current,
          quantity: current.quantity + delta,
          version: current.version + 1,
        }
        return {
          status: 201,
          body: {
            item: current,
            adjustment: {
              id: id(70),
              delta,
              quantityAfter: current.quantity,
              reason,
              note: note || null,
              createdAt: '2026-12-24T10:00:00.000Z',
              author: 'Louve',
            },
          },
        }
      },
    })
    await openSpool()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajuster le stock de PLA noir' }),
    )
    expect(
      screen.getByRole('header', { name: 'Ajuster le stock de PLA noir' }),
    ).toBeOnTheScreen()
    expect(screen.getByText('Nouvelle quantité : 751 g')).toBeOnTheScreen()
    const confirm = screen.getByRole('button', {
      name: 'Valider l’ajustement',
    })

    // Removing more than the stock is refused before any request.
    await fireEvent.press(screen.getByRole('radio', { name: '− Retirer' }))
    expect(screen.getByRole('radio', { name: 'Utilisation' })).toBeChecked()
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '800')
    expect(
      screen.getByText(
        'Il n’en reste que 750 g : impossible d’en retirer autant.',
      ),
    ).toBeOnTheScreen()
    expect(confirm).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Quantité'), 'x')
    expect(confirm).toBeDisabled()

    // Another account used some filament meanwhile.
    current = { ...current, quantity: 500, version: 2 }
    await fireEvent.changeText(screen.getByLabelText('Quantité'), '50')
    await fireEvent.press(screen.getByRole('radio', { name: 'Perte ou casse' }))
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Bobine humide')
    await fireEvent.press(confirm)
    expect(
      await screen.findByText(
        'Le stock a changé pendant ta saisie : il est maintenant de 500 g. Vérifie la nouvelle quantité puis valide à nouveau.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByText('En stock : 500 g')).toBeOnTheScreen()
    expect(screen.getByText('Nouvelle quantité : 450 g')).toBeOnTheScreen()

    // The entry stays: confirming again sends the newer version.
    await fireEvent.press(confirm)
    expect(
      await screen.findByText('Stock de PLA noir mis à jour : 450 g.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('En stock : 450 g')).toBeOnTheScreen()
    const sent = sentTo(calls, 'POST', `${spoolPath}/adjustments`)
    expect(sent.map(({ body }) => body)).toEqual([
      { version: 1, delta: -50, reason: 'LOSS', note: 'Bobine humide' },
      { version: 2, delta: -50, reason: 'LOSS', note: 'Bobine humide' },
    ])
    expect(
      screen.queryByRole('header', { name: 'Ajuster le stock de PLA noir' }),
    ).toBeNull()

    // The list shows the stock returned before reading it again: the
    // reply waits until it has been seen.
    const reads = inventoryReads(calls).length
    const listRead = holdReplies('GET /inventory')
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.getByText('En stock : 450 g')).toBeOnTheScreen()
    await waitFor(() => expect(inventoryReads(calls)).toHaveLength(reads + 1))
    await listRead()
  },
)

itAcrossScreens('shows a failed adjustment and closes the panel', async () => {
  await start([spool], {
    [`POST ${spoolPath}/adjustments`]: apiError('INSUFFICIENT_STOCK', 400, {
      quantity: 3,
    }),
  })
  await openSpool()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajuster le stock de PLA noir' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Valider l’ajustement' }),
  )
  expect(
    await screen.findByText(
      'Le stock ne peut pas devenir négatif : il reste 3.',
    ),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByRole('alert')).toBeNull()
})

itAcrossScreens(
  'edits an item, and shows the newer values of a conflict',
  async () => {
    const newer = {
      ...spool,
      name: 'PLA noir mat',
      location: 'Étagère',
      version: 2,
    }
    let saved = 0
    const { calls } = await start([spool], {
      [`PATCH ${spoolPath}`]: ({ body }: Sent) => {
        const { version, ...fields } = body as { version: number }
        if (version !== newer.version) return conflict(newer)
        saved += 1
        return { body: { ...newer, ...fields, version: 3 } }
      },
    })
    await openSpool()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Modifier PLA noir' }),
    )
    // The unit is fixed after the creation.
    expect(screen.getByRole('radio', { name: 'Grammes' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Grammes' })).toBeDisabled()
    expect(screen.queryByLabelText('Quantité en stock')).toBeNull()
    expect(screen.getByLabelText('Nom de l’article').props.value).toBe(
      'PLA noir',
    )

    await fireEvent.changeText(screen.getByLabelText('Note'), 'Pour le robot')
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(
      await screen.findByText(
        'Un autre profil a modifié cet article pendant ta saisie. Le formulaire affiche maintenant ses valeurs à jour : refais ta modification puis enregistre.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getByLabelText('Nom de l’article').props.value).toBe(
      'PLA noir mat',
    )
    expect(screen.getByLabelText('Emplacement').props.value).toBe('Étagère')
    expect(screen.getByLabelText('Note').props.value).toBe('')

    await fireEvent.press(screen.getByRole('radio', { name: 'Consommable' }))
    await fireEvent.changeText(
      screen.getByLabelText('Seuil de stock bas'),
      '100',
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('PLA noir mat modifié.')).toBeOnTheScreen()
    expect(saved).toBe(1)
    expect(sentTo(calls, 'PATCH', spoolPath).at(-1)!.body).toEqual({
      name: 'PLA noir mat',
      category: 'CONSUMABLE',
      lowStockThreshold: 100,
      location: 'Étagère',
      note: '',
      version: 2,
    })
    expect(screen.getByText('Consommable')).toBeOnTheScreen()
    expect(screen.getByText('Seuil bas : 100 g')).toBeOnTheScreen()
  },
)

itAcrossScreens('shows a failed edit, then cancels it', async () => {
  await start([spool], {
    [`PATCH ${spoolPath}`]: apiError('INTERNAL_ERROR', 500),
  })
  await openSpool()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Modifier PLA noir' }),
  )
  await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }))
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByLabelText('Nom de l’article')).toBeNull()
})

itAcrossScreens('reads the history of an item page by page', async () => {
  const entry = (n: number, delta: number, author: string | null) => ({
    id: id(n),
    delta,
    quantityAfter: 750,
    reason: delta > 0 ? 'PURCHASE' : 'USE',
    note: n === 80 ? 'Projet robot' : null,
    createdAt: '2026-12-20T10:00:00.000Z',
    author,
  })
  const { calls } = await start([spool, screws], {
    [`GET ${spoolPath}/adjustments`]: ({ url }: Sent) =>
      new URL(url).searchParams.get('page') === '1'
        ? { body: { entries: [entry(80, -50, 'Louve')], hasMore: true } }
        : { body: { entries: [entry(81, 800, null)], hasMore: false } },
    [`GET /inventory/${screws.id}/adjustments`]: {
      body: { entries: [], hasMore: false },
    },
  })
  await openSpool()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Historique de PLA noir' }),
  )
  expect(await screen.findByText('−50 g · Utilisation')).toBeOnTheScreen()
  expect(screen.getByText('Stock après : 750 g')).toBeOnTheScreen()
  expect(screen.getByText(/^Par Louve · /)).toBeOnTheScreen()
  expect(screen.getByText('Projet robot')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Page suivante' }))
  expect(
    await screen.findByText('+800 g · Achat ou réception'),
  ).toBeOnTheScreen()
  expect(screen.getByText(/^Par Profil supprimé · /)).toBeOnTheScreen()

  // Pulling down reads the journal again.
  const reads = sentTo(calls, 'GET', `${spoolPath}/adjustments`).length
  await pullToRefresh()
  expect(sentTo(calls, 'GET', `${spoolPath}/adjustments`)).toHaveLength(
    reads + 1,
  )

  await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Voir l’article · Vis M3' }),
  )
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Historique de Vis M3' }),
  )
  expect(
    await screen.findByText('Aucun mouvement enregistré pour cet article.'),
  ).toBeOnTheScreen()
  // A second press closes the panel.
  await fireEvent.press(
    screen.getByRole('button', { name: 'Historique de Vis M3' }),
  )
  expect(
    screen.queryByText('Aucun mouvement enregistré pour cet article.'),
  ).toBeNull()
})

itAcrossScreens('deletes an item after a conflict and a refusal', async () => {
  let step = 0
  const { calls, state } = await start([spool, screws], {
    [`DELETE ${spoolPath}`]: () => {
      step += 1
      if (step === 1) return conflict({ ...spool, quantity: 600, version: 2 })
      if (step === 2) return apiError('ITEM_IN_USE', 409, { count: 2 })
      state.items = state.items.filter(({ id }) => id !== spool.id)
      return { status: 204 }
    },
  })
  await openSpool()
  const deletion = screen.getByRole('button', { name: 'Supprimer PLA noir' })
  await fireEvent.press(deletion)
  await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.queryByText(/Cette action est définitive/)).toBeNull()
  await fireEvent.press(deletion)
  expect(
    screen.getByText(
      'L’article et tout son historique seront supprimés. Cette action est définitive.',
    ),
  ).toBeOnTheScreen()
  const confirm = screen.getByRole('button', { name: 'Supprimer l’article' })
  await fireEvent.press(confirm)
  expect(
    await screen.findByText(
      'Un autre profil vient de modifier cet article : il en reste maintenant 600 g. Vérifie-le, puis confirme à nouveau la suppression.',
    ),
  ).toBeOnTheScreen()
  await fireEvent.press(confirm)
  expect(
    await screen.findByText(
      'Cet article figure dans le matériel de 2 projets. Retire-le de ce matériel avant de le supprimer.',
    ),
  ).toBeOnTheScreen()
  await fireEvent.press(confirm)
  expect(
    await screen.findByText('PLA noir supprimé avec son historique.'),
  ).toBeOnTheScreen()
  expect(
    sentTo(calls, 'DELETE', spoolPath).map(({ url }) =>
      new URL(url).searchParams.get('version'),
    ),
  ).toEqual(['1', '2', '2'])

  // The list no longer shows it, even before reading it again: the reply
  // waits until the list has been seen.
  const listRead = holdReplies('GET /inventory')
  const reads = inventoryReads(calls).length
  await fireEvent.press(
    screen.getByRole('button', { name: 'Inventaire de l’atelier' }),
  )
  expect(screen.queryByRole('header', { name: 'PLA noir' })).toBeNull()
  expect(screen.getByRole('header', { name: 'Vis M3' })).toBeOnTheScreen()
  // Read again, with screws added meanwhile: the reply shows, still
  // without the item deleted.
  await waitFor(() => expect(inventoryReads(calls)).toHaveLength(reads + 1))
  state.items = state.items.map((entry) =>
    entry.id === screws.id ? { ...entry, quantity: 9, version: 3 } : entry,
  )
  await listRead()
  expect(await screen.findByText('En stock : 9 pièces')).toBeOnTheScreen()
  expect(screen.queryByRole('header', { name: 'PLA noir' })).toBeNull()
})

itAcrossScreens(
  'takes an item deleted by another account out of the list',
  async () => {
    const { state } = await start([spool, screws], {
      [`PATCH ${spoolPath}`]: apiError('NOT_FOUND', 404),
      [`GET ${spoolPath}/adjustments`]: {
        body: { entries: [], hasMore: false },
      },
    })
    await openSpool()
    state.items = [screws]
    await fireEvent.press(
      screen.getByRole('button', { name: 'Modifier PLA noir' }),
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(
      await screen.findByText('La ressource est introuvable.'),
    ).toBeOnTheScreen()
    // Opening another panel clears the outcome of the last write.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Historique de PLA noir' }),
    )
    expect(screen.queryByText('La ressource est introuvable.')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    expect(screen.queryByRole('header', { name: 'PLA noir' })).toBeNull()
    expect(screen.getByRole('header', { name: 'Vis M3' })).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'keeps an adjustment going when its panel closes meanwhile',
  async () => {
    let answer: () => void = () => {}
    let current = { ...spool }
    const { calls } = await start([spool], {
      [`POST ${spoolPath}/adjustments`]: ({ body }: Sent) =>
        new Promise((resolve) => {
          answer = () => {
            const { delta, reason } = body as { delta: number; reason: string }
            current = {
              ...current,
              quantity: current.quantity + delta,
              version: current.version + 1,
            }
            resolve({
              status: 201,
              body: {
                item: current,
                adjustment: {
                  id: id(71),
                  delta,
                  quantityAfter: current.quantity,
                  reason,
                  note: null,
                  createdAt: '2026-12-24T10:00:00.000Z',
                  author: 'Louve',
                },
              },
            })
          }
        }),
      [`GET ${spoolPath}/adjustments`]: {
        body: { entries: [], hasMore: false },
      },
    })
    await openSpool()
    const adjust = screen.getByRole('button', {
      name: 'Ajuster le stock de PLA noir',
    })
    await fireEvent.press(adjust)
    await fireEvent.press(
      screen.getByRole('button', { name: 'Valider l’ajustement' }),
    )
    // No other panel opens before the answer comes, but this one closes.
    const history = screen.getByRole('button', {
      name: 'Historique de PLA noir',
    })
    expect(history).toBeDisabled()
    await fireEvent.press(screen.getByRole('button', { name: 'Annuler' }))
    expect(
      screen.queryByRole('button', { name: 'Valider l’ajustement' }),
    ).toBeNull()
    await act(async () => answer())
    expect(
      await screen.findByText('Stock de PLA noir mis à jour : 751 g.'),
    ).toBeOnTheScreen()
    expect(screen.getByText('En stock : 751 g')).toBeOnTheScreen()
    expect(history).toBeEnabled()

    // A new adjustment may be confirmed.
    await fireEvent.press(adjust)
    await fireEvent.press(
      screen.getByRole('button', { name: 'Valider l’ajustement' }),
    )
    await act(async () => answer())
    expect(
      await screen.findByText('Stock de PLA noir mis à jour : 752 g.'),
    ).toBeOnTheScreen()
    expect(
      sentTo(calls, 'POST', `${spoolPath}/adjustments`).map(
        ({ body }) => (body as { version: number }).version,
      ),
    ).toEqual([1, 2])
  },
)
