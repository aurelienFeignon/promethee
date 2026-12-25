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
import {
  cardOf,
  conflict,
  item,
  line,
  materialsPath,
  itAcrossScreens,
  openRobot,
  workshopServer,
} from './test/workshop'
import type { Item, Line } from './test/workshop'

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
})
const screws = item(21, {
  name: 'Vis M3',
  category: 'HARDWARE',
  quantity: 4,
  lowStockThreshold: 10,
  lowStock: true,
})
const motor = item(22, {
  name: 'Moteur N20',
  category: 'ELECTRONICS',
  quantity: 2,
  lowStockThreshold: 1,
})
const spoolLine: Line = { ...line(30, spool, 300), note: 'Châssis' }
const screwsLine = line(31, screws, 12)
const motorLine = line(32, motor, 2)
const linePath = (entry: Line) => `${materialsPath}/${entry.id}`

async function start(
  items: Item[],
  lines: Line[],
  overrides: Record<string, unknown> = {},
) {
  const served = workshopServer(items, lines, overrides)
  await render(<App server={server} retry={false} />)
  await openRobot()
  return served
}

const billReads = (calls: Sent[]) => sentTo(calls, 'GET', materialsPath).length

/** Card of a line of the bill. */
const lineCard = (name: string) => cardOf(name, /^Retirer .* du matériel$/)

itAcrossScreens(
  'shows the bill against the stock and opens an item',
  async () => {
    const { calls, state } = await start(
      [spool, screws, motor],
      [spoolLine, screwsLine, motorLine],
    )
    expect(
      await screen.findByText(
        '3 articles prévus · 1 article manque : Vis M3 (il manque 8 pièces).',
      ),
    ).toBeOnTheScreen()
    const spoolCard = lineCard('PLA noir')
    expect(spoolCard.getByText('En stock')).toBeOnTheScreen()
    expect(spoolCard.getByText('Prévu : 300 g')).toBeOnTheScreen()
    expect(spoolCard.getByText('En stock : 750 g')).toBeOnTheScreen()
    expect(spoolCard.getByText('Il en restera 450 g.')).toBeOnTheScreen()
    expect(spoolCard.getByText('Châssis')).toBeOnTheScreen()
    const screwsCard = lineCard('Vis M3')
    expect(screwsCard.getByText('Manque 8 pièces')).toBeOnTheScreen()
    expect(screwsCard.queryByText(/Il en restera/)).toBeNull()
    expect(
      lineCard('Moteur N20').getByText('Stock bas après usage'),
    ).toBeOnTheScreen()

    // An item opens with the stock the bill read, then reads it again: the
    // reply waits until the stock read by the bill has been seen.
    state.items = state.items.map((entry) =>
      entry.id === screws.id ? { ...entry, quantity: 6, version: 2 } : entry,
    )
    const itemRead = holdReplies(`GET /inventory/${screws.id}`)
    await fireEvent.press(
      screwsCard.getByRole('button', {
        name: 'Voir Vis M3 dans l’inventaire',
      }),
    )
    expect(screen.getByText('En stock : 4 pièces')).toBeOnTheScreen()
    await itemRead()
    expect(await screen.findByText('En stock : 6 pièces')).toBeOnTheScreen()
    expect(sentTo(calls, 'GET', `/inventory/${screws.id}`)).toHaveLength(1)
  },
)

itAcrossScreens('tells an empty bill covered by the stock', async () => {
  await start([spool], [])
  expect(
    await screen.findByText('Aucun matériel prévu pour ce projet.'),
  ).toBeOnTheScreen()
  expect(
    screen.queryByRole('button', { name: 'Consommer pour ce projet' }),
  ).toBeNull()
})

itAcrossScreens('adds an item of the inventory to the bill', async () => {
  const { calls, state } = await start([spool, screws, motor], [spoolLine], {
    [`POST ${materialsPath}`]: ({ body }: Sent) => {
      const { itemId, quantity, note } = body as {
        itemId: string
        quantity: number
        note: string
      }
      const added = {
        ...line(
          33,
          state.items.find(({ id }) => id === itemId)!,
          quantity,
        ),
        note: note || null,
      }
      return { status: 201, body: added }
    },
  })
  expect(
    await screen.findByText(
      '1 article prévu · Le stock couvre tout le matériel prévu.',
    ),
  ).toBeOnTheScreen()
  const add = screen.getByRole('button', { name: 'Ajouter au projet' })
  // The items are read once the field is used.
  expect(sentTo(calls, 'GET', '/inventory')).toHaveLength(0)
  await fireEvent.press(add)
  expect(
    screen.getByText('Choisis un article de l’inventaire.'),
  ).toBeOnTheScreen()

  await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
  // An item already listed is not offered.
  expect(
    await screen.findByRole('radio', { name: 'Vis M3 · 4 pièces en stock' }),
  ).toBeOnTheScreen()
  expect(screen.queryByRole('radio', { name: /^PLA noir/ })).toBeNull()

  await fireEvent.changeText(
    screen.getByLabelText('Article de l’inventaire'),
    'mot',
  )
  await waitFor(() =>
    expect(
      screen.queryByRole('radio', { name: 'Vis M3 · 4 pièces en stock' }),
    ).toBeNull(),
  )
  expect(
    new URL(sentTo(calls, 'GET', '/inventory').at(-1)!.url).searchParams.get(
      'search',
    ),
  ).toBe('mot')
  await fireEvent.press(
    screen.getByRole('radio', { name: 'Moteur N20 · 2 pièces en stock' }),
  )
  expect(screen.getByText('Unité : Pièces.')).toBeOnTheScreen()
  await fireEvent.changeText(screen.getByLabelText('Quantité prévue'), '0')
  await fireEvent.press(add)
  expect(
    screen.getByText('Saisis un nombre entier entre 1 et 1 000 000.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', materialsPath)).toHaveLength(0)

  const reads = billReads(calls)
  await fireEvent.changeText(screen.getByLabelText('Quantité prévue'), '2')
  await fireEvent.changeText(screen.getByLabelText('Note'), 'Roues')
  await fireEvent.press(add)
  expect(
    await screen.findByText('Moteur N20 ajouté au matériel du projet.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', materialsPath)[0]!.body).toEqual({
    itemId: motor.id,
    quantity: 2,
    note: 'Roues',
  })
  expect(lineCard('Moteur N20').getByText('Roues')).toBeOnTheScreen()
  // The line returned joins the bill, which is not read again.
  expect(billReads(calls)).toBe(reads)
  expect(screen.getByLabelText('Article de l’inventaire').props.value).toBe('')
  expect(screen.getByLabelText('Quantité prévue').props.value).toBe('1')
})

itAcrossScreens(
  'tells an item another account listed first, and reads the bill again',
  async () => {
    const other = line(34, screws, 3)
    const { calls, state } = await start([spool, screws], [spoolLine], {
      [`POST ${materialsPath}`]: () => {
        state.lines = [spoolLine, other]
        return conflict(other)
      },
    })
    await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
    await fireEvent.press(
      await screen.findByRole('radio', {
        name: 'Vis M3 · 4 pièces en stock',
      }),
    )
    const reads = billReads(calls)
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajouter au projet' }),
    )
    expect(
      await screen.findByText(
        'Vis M3 figure déjà dans le matériel de ce projet. Modifie sa ligne pour changer la quantité.',
      ),
    ).toBeOnTheScreen()
    expect(lineCard('Vis M3').getByText('Prévu : 3 pièces')).toBeOnTheScreen()
    await waitFor(() => expect(billReads(calls)).toBe(reads + 1))
  },
)

itAcrossScreens('shows why an item cannot be added', async () => {
  await start([spool, screws], [], {
    [`POST ${materialsPath}`]: apiError('MATERIAL_LIMIT', 400, { limit: 100 }),
  })
  await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
  await fireEvent.press(
    await screen.findByRole('radio', { name: 'PLA noir · 750 g en stock' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  expect(
    await screen.findByText(
      'Ce projet prévoit déjà 100 articles. Retire une ligne avant d’en ajouter une autre.',
    ),
  ).toBeOnTheScreen()
})

itAcrossScreens('leads an empty inventory to the inventory', async () => {
  await start([], [])
  await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
  expect(
    await screen.findByText('L’inventaire de l’atelier est vide.'),
  ).toBeOnTheScreen()
  await fireEvent.press(
    screen.getByRole('button', {
      name: 'Ajouter des articles à l’inventaire',
    }),
  )
  expect(await screen.findByText('L’inventaire est vide.')).toBeOnTheScreen()
})

itAcrossScreens('offers ten items at once, and tells the others', async () => {
  const many = Array.from({ length: 12 }, (_, n) =>
    item(100 + n, { name: `Pièce ${n + 1}` }),
  )
  await start(many, [])
  await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
  expect(
    await screen.findByText(
      '2 autres articles correspondent : précise la recherche.',
    ),
  ).toBeOnTheScreen()
  expect(screen.getAllByRole('radio', { name: /^Pièce / })).toHaveLength(10)
  await fireEvent.changeText(
    screen.getByLabelText('Article de l’inventaire'),
    'zzz',
  )
  expect(
    await screen.findByText('Aucun article disponible ne correspond.'),
  ).toBeOnTheScreen()
})

itAcrossScreens(
  'edits a line, and shows the newer values of a conflict',
  async () => {
    const newer = { ...spoolLine, quantity: 400, note: null, version: 2 }
    const bill: Line[] = [spoolLine]
    const { calls } = await start([spool], bill, {
      [`PATCH ${linePath(spoolLine)}`]: ({ body }: Sent) => {
        const change = body as { version: number; quantity: number }
        // Another account saved the line first.
        bill[0] = newer
        if (change.version !== newer.version) return conflict(newer)
        return { body: { ...newer, ...change, version: 3 } }
      },
    })
    await fireEvent.press(
      screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
    )
    // The add form shares the labels: the fields of the line come first.
    const [amount] = screen.getAllByLabelText('Quantité prévue')
    expect(amount!.props.value).toBe('300')
    const [save] = screen.getAllByRole('button', { name: 'Enregistrer' })
    await fireEvent.changeText(amount!, '0')
    expect(save).toBeDisabled()
    await fireEvent.changeText(amount!, '350')
    await fireEvent.press(save!)
    expect(
      await screen.findByText(
        'Un autre profil a modifié cette ligne pendant ta saisie. Le formulaire affiche ses valeurs à jour : refais ta modification puis enregistre.',
      ),
    ).toBeOnTheScreen()
    expect(screen.getAllByLabelText('Quantité prévue')[0]!.props.value).toBe(
      '400',
    )
    expect(screen.getAllByLabelText('Note')[0]!.props.value).toBe('')

    await fireEvent.changeText(screen.getAllByLabelText('Note')[0]!, 'Coque')
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Enregistrer' })[0]!,
    )
    expect(
      await screen.findByText('Ligne de PLA noir enregistrée.'),
    ).toBeOnTheScreen()
    expect(lineCard('PLA noir').getByText('Coque')).toBeOnTheScreen()
    expect(
      sentTo(calls, 'PATCH', linePath(spoolLine)).map(({ body }) => body),
    ).toEqual([
      { quantity: 350, note: 'Châssis', version: 1 },
      { quantity: 400, note: 'Coque', version: 2 },
    ])
  },
)

itAcrossScreens('shows a failed edit, then cancels it', async () => {
  await start([spool], [spoolLine], {
    [`PATCH ${linePath(spoolLine)}`]: apiError('INTERNAL_ERROR', 500),
  })
  await fireEvent.press(
    screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
  )
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'Enregistrer' })[0]!,
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Annuler' })[0]!)
  expect(
    screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
  ).toBeOnTheScreen()
  expect(screen.queryByRole('alert')).toBeNull()
})

itAcrossScreens('removes a line after a conflict and an error', async () => {
  let step = 0
  const bill = [spoolLine, screwsLine]
  const { calls } = await start([spool, screws], bill, {
    [`DELETE ${linePath(spoolLine)}`]: () => {
      step += 1
      if (step === 1) {
        bill[0] = { ...spoolLine, version: 2 }
        return conflict(bill[0])
      }
      if (step === 2) return apiError('INTERNAL_ERROR', 500)
      return { status: 204 }
    },
  })
  const remove = () =>
    fireEvent.press(
      screen.getByRole('button', { name: 'Retirer PLA noir du matériel' }),
    )
  const reads = billReads(calls)
  await remove()
  expect(
    await screen.findByText(
      'Un autre profil a modifié la ligne de PLA noir entre-temps. Vérifie-la, puis retire-la à nouveau si besoin.',
    ),
  ).toBeOnTheScreen()
  await waitFor(() => expect(billReads(calls)).toBe(reads + 1))
  await remove()
  expect(await lineCard('PLA noir').findByRole('alert')).toBeOnTheScreen()
  await remove()
  expect(
    await screen.findByText(
      'PLA noir retiré du matériel. L’article reste dans l’inventaire.',
    ),
  ).toBeOnTheScreen()
  expect(screen.queryByRole('header', { name: 'PLA noir' })).toBeNull()
  expect(
    sentTo(calls, 'DELETE', linePath(spoolLine)).map(({ url }) =>
      new URL(url).searchParams.get('version'),
    ),
  ).toEqual(['1', '2', '2'])
  expect(billReads(calls)).toBe(reads + 1)
})

itAcrossScreens('uses the material the stock covers', async () => {
  const used = { ...spool, quantity: 450, version: 2 }
  const { calls, state } = await start(
    [spool, screws, motor],
    [spoolLine, screwsLine, motorLine],
    {
      [`POST ${materialsPath}/consumption`]: () => {
        // The server takes the use out of its stock too.
        state.items = state.items.map((entry) =>
          entry.id === spool.id ? used : entry,
        )
        return {
          body: { entries: [line(30, used, 300, 1), screwsLine, motorLine] },
        }
      },
    },
  )
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Consommer pour ce projet' }),
  )
  expect(
    screen.getByRole('header', {
      name: 'Consommer le matériel de Construire notre robot',
    }),
  ).toBeOnTheScreen()
  const spoolChoice = screen.getByRole('checkbox', {
    name: 'PLA noir : utiliser 300 g',
  })
  const screwsChoice = screen.getByRole('checkbox', {
    name: 'Vis M3 : utiliser 12 pièces',
  })
  const motorChoice = screen.getByRole('checkbox', {
    name: 'Moteur N20 : utiliser 2 pièces',
  })
  expect(spoolChoice).toBeChecked()
  expect(screen.getByText('Stock : 750 g → 450 g')).toBeOnTheScreen()
  // A line the stock does not cover is not offered.
  expect(screwsChoice).not.toBeChecked()
  expect(screwsChoice).toBeDisabled()
  expect(
    screen.getByText(
      'Il manque 8 pièces : complète le stock avant de le consommer.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.getByText('Le stock de 2 articles va diminuer.'),
  ).toBeOnTheScreen()
  await fireEvent.press(motorChoice)
  expect(motorChoice).not.toBeChecked()
  expect(
    screen.getByText('Le stock de 1 article va diminuer.'),
  ).toBeOnTheScreen()
  await fireEvent.press(motorChoice)
  await fireEvent.press(motorChoice)

  await fireEvent.press(
    screen.getByRole('button', { name: 'Confirmer la consommation' }),
  )
  expect(
    await screen.findByText(
      'Stock de 1 article mis à jour. L’historique de l’inventaire indique le projet.',
    ),
  ).toBeOnTheScreen()
  expect(
    sentTo(calls, 'POST', `${materialsPath}/consumption`)[0]!.body,
  ).toEqual({
    materials: [{ id: spoolLine.id, version: 1, itemVersion: 1 }],
  })
  expect(lineCard('PLA noir').getByText('En stock : 450 g')).toBeOnTheScreen()

  // The page of the item shows the stock the use returned, before its
  // reply to the new read lands: another account used 10 g meanwhile.
  const itemRead = holdReplies(`GET /inventory/${spool.id}`)
  await fireEvent.press(
    screen.getByRole('button', { name: 'Voir PLA noir dans l’inventaire' }),
  )
  expect(screen.getByText('En stock : 450 g')).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', `/inventory/${spool.id}`)).toHaveLength(1)
  state.items = state.items.map((entry) =>
    entry.id === spool.id ? { ...used, quantity: 440, version: 3 } : entry,
  )
  await itemRead()
  expect(await screen.findByText('En stock : 440 g')).toBeOnTheScreen()
})

itAcrossScreens(
  'keeps the choices still possible after a conflict and a refusal',
  async () => {
    let step = 0
    const emptied = { ...motor, quantity: 0, version: 2 }
    const bill = [spoolLine, motorLine]
    const { calls } = await start([spool, motor], bill, {
      [`POST ${materialsPath}/consumption`]: () => {
        step += 1
        // Another account used the motors first, then some filament.
        bill[1] = line(32, emptied, 2)
        if (step === 1)
          return {
            status: 409,
            body: { error: { code: 'CONFLICT' }, current: { entries: bill } },
          }
        bill[0] = line(30, { ...spool, quantity: 100, version: 2 }, 300)
        return {
          status: 400,
          body: {
            error: { code: 'INSUFFICIENT_STOCK', params: { count: 1 } },
            shortages: [
              {
                materialId: spoolLine.id,
                itemId: spool.id,
                name: 'PLA noir',
                unit: 'GRAM',
                required: 300,
                available: 100,
                shortage: 200,
              },
            ],
          },
        }
      },
    })
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Consommer pour ce projet' }),
    )
    const confirm = screen.getByRole('button', {
      name: 'Confirmer la consommation',
    })
    await fireEvent.press(confirm)
    expect(
      await screen.findByText(
        'Le stock ou le matériel a changé pendant ta saisie. Les quantités affichées sont à jour : vérifie ta sélection puis confirme à nouveau.',
      ),
    ).toBeOnTheScreen()
    const motorChoice = screen.getByRole('checkbox', {
      name: 'Moteur N20 : utiliser 2 pièces',
    })
    expect(motorChoice).toBeDisabled()
    expect(motorChoice).not.toBeChecked()
    expect(
      screen.getByText('Le stock de 1 article va diminuer.'),
    ).toBeOnTheScreen()

    const reads = billReads(calls)
    await fireEvent.press(confirm)
    expect(
      await screen.findByText(
        'Rien n’a été consommé : le stock ne couvre pas cet article. PLA noir : 100 g en stock pour 300 g prévus',
      ),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('checkbox', { name: 'PLA noir : utiliser 300 g' }),
    ).toBeDisabled()
    expect(
      screen.getByText(
        'Il manque 200 g : complète le stock avant de le consommer.',
      ),
    ).toBeOnTheScreen()
    expect(confirm).toBeDisabled()
    expect(billReads(calls)).toBe(reads + 1)
    expect(
      sentTo(calls, 'POST', `${materialsPath}/consumption`).map(
        ({ body }) => body,
      ),
    ).toEqual([
      {
        materials: [
          { id: spoolLine.id, version: 1, itemVersion: 1 },
          { id: motorLine.id, version: 1, itemVersion: 1 },
        ],
      },
      { materials: [{ id: spoolLine.id, version: 1, itemVersion: 1 }] },
    ])

    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Annuler' })[0]!,
    )
    expect(
      screen.getByRole('button', { name: 'Consommer pour ce projet' }),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens('shows a failed use', async () => {
  await start([spool], [spoolLine], {
    [`POST ${materialsPath}/consumption`]: apiError('INTERNAL_ERROR', 500),
  })
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Consommer pour ce projet' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Confirmer la consommation' }),
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
})

itAcrossScreens(
  'tells an item deleted from its page when back to it',
  async () => {
    const { state } = await start([spool], [spoolLine], {
      [`DELETE /inventory/${spool.id}`]: () => {
        state.items = []
        return { status: 204 }
      },
    })
    await fireEvent.press(
      screen.getByRole('button', { name: 'Voir PLA noir dans l’inventaire' }),
    )
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Supprimer PLA noir' }),
    )
    await fireEvent.press(
      screen.getByRole('button', { name: 'Supprimer l’article' }),
    )
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Inventaire de l’atelier' }),
    )
    expect(await screen.findByText('L’inventaire est vide.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    expect(
      await screen.findByText('La ressource est introuvable.'),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'keeps a line saving when its edit is cancelled meanwhile',
  async () => {
    let answer: () => void = () => {}
    let version = 1
    const { calls } = await start([spool], [spoolLine], {
      [`PATCH ${linePath(spoolLine)}`]: ({ body }: Sent) =>
        new Promise((resolve) => {
          answer = () => {
            version += 1
            resolve({
              body: { ...spoolLine, ...(body as object), version },
            })
          }
        }),
    })
    const edit = screen.getByRole('button', {
      name: 'Modifier la ligne de PLA noir',
    })
    await fireEvent.press(edit)
    await fireEvent.changeText(
      screen.getAllByLabelText('Quantité prévue')[0]!,
      '320',
    )
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Enregistrer' })[0]!,
    )
    // The edit is cancelled before the answer comes.
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Annuler' })[0]!,
    )
    // Nothing else starts before the answer comes.
    expect(
      screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Consommer pour ce projet' }),
    ).toBeDisabled()
    await act(async () => answer())
    expect(
      await screen.findByText('Ligne de PLA noir enregistrée.'),
    ).toBeOnTheScreen()
    expect(lineCard('PLA noir').getByText('Prévu : 320 g')).toBeOnTheScreen()

    // A new edit may be saved.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
    )
    await fireEvent.press(
      screen.getAllByRole('button', { name: 'Enregistrer' })[0]!,
    )
    await act(async () => answer())
    await waitFor(() =>
      expect(sentTo(calls, 'PATCH', linePath(spoolLine))).toHaveLength(2),
    )
    expect(
      sentTo(calls, 'PATCH', linePath(spoolLine)).map(
        ({ body }) => (body as { version: number }).version,
      ),
    ).toEqual([1, 2])
  },
)

itAcrossScreens('keeps a form opened while another write runs', async () => {
  let answer: () => void = () => {}
  const { state } = await start([spool, screws], [spoolLine], {
    [`POST ${materialsPath}`]: ({ body }: Sent) =>
      new Promise((resolve) => {
        answer = () =>
          resolve({
            status: 201,
            body: line(
              33,
              state.items[1]!,
              (body as { quantity: number }).quantity,
            ),
          })
      }),
  })
  await fireEvent(screen.getByLabelText('Article de l’inventaire'), 'focus')
  await fireEvent.press(
    await screen.findByRole('radio', { name: 'Vis M3 · 4 pièces en stock' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter au projet' }),
  )
  // The line form opens while the item is being added.
  await fireEvent.press(
    screen.getByRole('button', { name: 'Modifier la ligne de PLA noir' }),
  )
  await act(async () => answer())
  expect(
    await screen.findByText('Vis M3 ajouté au matériel du projet.'),
  ).toBeOnTheScreen()
  expect(screen.getAllByLabelText('Quantité prévue')[0]!.props.value).toBe(
    '300',
  )
  expect(screen.getAllByRole('button', { name: 'Enregistrer' })).toHaveLength(1)
})
