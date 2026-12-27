import { Linking } from 'react-native'
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import {
  circuitLessonPaths,
  circuitRefusalText,
  circuitSimulators,
  circuitStopConduct,
} from '@promethee/api-client'
import { App } from './App'
import {
  apiError,
  holdReplies,
  learning,
  sentTo,
  server,
  secureStore,
  storeSession,
} from './test/api'
import type { Reply, Sent } from './test/api'
import { inaccessibleControls } from './test/a11y'
import { cacheText } from './test/assistant'
import { appState } from './test/screen'
import {
  item,
  itAcrossScreens,
  openInventory,
  openRobot,
  workshopServer,
} from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
  // The mock of React Native outlives `restoreAllMocks`: its calls too.
  jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined)
})

afterEach(() => jest.restoreAllMocks())

const checkPath = '/circuits/check'
const led = item(5, { name: 'LED rouge 5 mm', category: 'ELECTRONICS' })
const stopRule = new RegExp(circuitStopConduct.fr)

/** A check that found a LED without its resistor, and a free pin. */
const problems = {
  verdict: 'problems',
  refusals: [],
  issues: [
    { code: 'led-no-resistor', severity: 'problem', parts: ['LED1'] },
    {
      code: 'pin-unconnected',
      severity: 'warning',
      parts: ['LED1'],
      pin: 'cathode',
    },
  ],
  materials: [
    {
      kind: 'led',
      parts: ['LED1'],
      itemId: led.id,
      name: led.name,
      unit: 'PIECE',
      required: 1,
      available: 0,
      shortage: 1,
      status: 'short',
    },
    {
      kind: 'battery',
      parts: ['B1'],
      itemId: null,
      name: null,
      unit: null,
      required: 1,
      available: null,
      shortage: 0,
      status: 'not-linked',
    },
  ],
}

/** The lesson pages a refusal or a gate leads to, in the app. */
function lessonRoutes(path: string) {
  const course = path.split('/')[2]!
  return {
    [`GET /paths/${course}`]: { body: learning.course },
    'GET /artifacts': { body: learning.artifacts },
    [`GET ${path}`]: { body: learning.lesson },
    [`GET ${path}/exercise`]: { body: learning.exercise },
    [`GET ${path}/bookmark`]: { body: { step: null, furthestStep: null } },
    [`GET ${path}/completion`]: { body: { completedAt: null } },
    [`GET ${path}/quiz`]: { body: learning.quiz },
    [`GET ${path}/realization`]: { body: { realization: null } },
  }
}

function circuitServer(
  check: Reply | ((sent: Sent) => Reply) = { body: problems },
  routes: Record<string, unknown> = {},
) {
  return workshopServer([led], [], { [`POST ${checkPath}`]: check, ...routes })
}

async function openCircuit() {
  await render(<App server={server} retry={false} />)
  await openInventory()
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Vérifier mon schéma' }),
  )
  await screen.findByRole('header', { name: 'Les pièces' })
}

const press = (name: string, index = 0) =>
  fireEvent.press(screen.getAllByRole('radio', { name })[index]!)

/** Two cells and a red LED, joined by one connection. */
async function describeLed() {
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  await press('LED', 1)
  await press('Verte')
  await fireEvent.changeText(screen.getAllByLabelText('Nom')[1]!, 'LED1')
  await press(led.name, 1)
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une liaison' }),
  )
  await press('B1 · +', 0)
  await press('LED1 · anode', 1)
}

const checkButton = () =>
  screen.getByRole('button', { name: 'Vérifier le schéma' })

itAcrossScreens(
  'checks a described diagram and tells what the child can do',
  async () => {
    const { calls } = circuitServer()
    await openCircuit()
    // The rule of the lessons, word for word, before any check.
    expect(screen.getByText(stopRule)).toBeOnTheScreen()
    expect(
      screen.getAllByText('L’outil a vérifié le schéma, pas ton montage.'),
    ).toHaveLength(1)
    expect(checkButton()).toBeDisabled()
    await describeLed()
    await fireEvent.press(checkButton())
    expect(
      await screen.findByRole('header', { name: 'Ce que l’outil a trouvé' }),
    ).toBeOnTheScreen()
    expect(sentTo(calls, 'POST', checkPath).map(({ body }) => body)).toEqual([
      {
        parts: [
          { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
          { id: 'LED1', kind: 'led', color: 'green', itemId: led.id },
        ],
        nets: [{ pins: ['B1.+', 'LED1.anode'] }],
      },
    ])
    expect(
      screen.getByText(
        'L’outil a trouvé des choses à corriger dans le schéma.',
      ),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('header', { name: 'À corriger dans le schéma' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/^• LED1 n’a pas de résistance en série/),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('header', { name: 'À regarder avec ton adulte' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/^• La broche cathode de LED1 n’est reliée à rien/),
    ).toBeOnTheScreen()
    expect(screen.getByText('il en manque 1')).toBeOnTheScreen()
    expect(screen.getByText('Piles dans un coupleur · B1')).toBeOnTheScreen()
    // The words stay next to the result, and the rule stays in sight.
    expect(
      screen.getAllByText('L’outil a vérifié le schéma, pas ton montage.'),
    ).toHaveLength(2)
    expect(screen.getByText(stopRule)).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'shows a refused diagram with the conduct word for word, and its lesson',
  async () => {
    const lesson = circuitLessonPaths[0]!
    circuitServer(
      {
        body: {
          verdict: 'refused',
          refusals: [{ code: 'mains-voltage', part: 'B1' }],
          issues: [],
          materials: [],
        },
      },
      lessonRoutes(lesson),
    )
    await openCircuit()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajouter une pièce' }),
    )
    await fireEvent.press(checkButton())
    expect(
      await screen.findByRole('header', { name: 'À montrer à ton adulte' }),
    ).toBeOnTheScreen()
    const answer = circuitRefusalText(['mains-voltage'], 'fr')
    expect(answer).toContain(circuitStopConduct.fr)
    expect(screen.getByText(answer)).toBeOnTheScreen()
    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Ouvrir la leçon « Orienter une LED en simulation »',
      }),
    )
    expect(await screen.findByText('Première esquisse')).toBeOnTheScreen()
    expect(Linking.openURL).not.toHaveBeenCalled()
  },
)

itAcrossScreens(
  'runs no check until the lessons are done and their quiz passed',
  async () => {
    const gate = { state: 'lessons' as 'lessons' | 'young' | 'open' }
    const missing = circuitLessonPaths[1]!
    circuitServer(
      () =>
        gate.state === 'lessons'
          ? apiError('LESSON_REQUIRED', 409, {
              missing: 'electrical-safety',
              path: missing,
            })
          : gate.state === 'young'
            ? apiError('TOO_YOUNG', 409, { minAge: 11 })
            : { body: problems },
      lessonRoutes(missing),
    )
    await openCircuit()
    await describeLed()
    await fireEvent.press(checkButton())
    expect(
      await screen.findByText(/^Termine d’abord avec ton adulte les leçons/),
    ).toBeOnTheScreen()
    expect(
      screen.queryByRole('header', { name: 'Ce que l’outil a trouvé' }),
    ).toBeNull()
    gate.state = 'young'
    await fireEvent.press(checkButton())
    expect(
      await screen.findByText(
        'La vérification de schéma est prévue à partir de 11 ans. Tu peux en parler à ton adulte.',
      ),
    ).toBeOnTheScreen()
    gate.state = 'open'
    await fireEvent.press(checkButton())
    expect(
      await screen.findByRole('header', { name: 'Ce que l’outil a trouvé' }),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens('opens the missing lesson of the gate in the app', async () => {
  const missing = circuitLessonPaths[1]!
  circuitServer(
    apiError('LESSON_REQUIRED', 409, {
      missing: 'electrical-safety',
      path: missing,
    }),
    lessonRoutes(missing),
  )
  await openCircuit()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  await fireEvent.press(checkButton())
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Ouvrir la leçon qui manque' }),
  )
  expect(await screen.findByText('Première esquisse')).toBeOnTheScreen()
})

itAcrossScreens('refuses a name taken twice before sending', async () => {
  const { calls } = circuitServer()
  await openCircuit()
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  await fireEvent.changeText(screen.getAllByLabelText('Nom')[1]!, 'B1')
  await fireEvent.press(checkButton())
  expect(
    await screen.findByText(
      'Le schéma n’est pas complet : vérifie les noms, les valeurs et les liaisons.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.getAllByText('Ce nom est déjà pris par une autre pièce.').length,
  ).toBeGreaterThan(0)
  expect(sentTo(calls, 'POST', checkPath)).toEqual([])
  // The errors follow the language of the moment.
  await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
  expect(
    (await screen.findAllByText('Another part already has this name.')).length,
  ).toBeGreaterThan(0)
  expect(
    screen.queryByText('Ce nom est déjà pris par une autre pièce.'),
  ).toBeNull()
  await fireEvent.press(screen.getByRole('radio', { name: 'French' }))
  await screen.findByRole('header', { name: 'Les pièces' })
  // Removing the second part clears the names and lets the check go.
  await fireEvent.press(
    screen.getAllByRole('button', { name: 'Retirer B1' })[1]!,
  )
  await fireEvent.press(checkButton())
  await waitFor(() => expect(sentTo(calls, 'POST', checkPath)).toHaveLength(1))
  expect(
    screen.queryByText('Ce nom est déjà pris par une autre pièce.'),
  ).toBeNull()
})

itAcrossScreens(
  'reads values of each kind and removes a connection',
  async () => {
    const { calls } = circuitServer()
    await openCircuit()
    for (let n = 0; n < 3; n++)
      await fireEvent.press(
        screen.getByRole('button', { name: 'Ajouter une pièce' }),
      )
    await press('Résistance', 1)
    await press('Autre carte', 2)
    await press('AAA', 0)
    await fireEvent.changeText(screen.getByLabelText('Nombre de piles'), '3')
    await fireEvent.changeText(screen.getByLabelText('Valeur (Ω)'), '4,7')
    await fireEvent.changeText(
      screen.getByLabelText('Ses broches, séparées par des virgules'),
      'VIN, GND',
    )
    await fireEvent.changeText(
      screen.getAllByLabelText('Libellé (facultatif)')[2]!,
      ' carte ',
    )
    await press('Sur une plaque d’essai')
    await fireEvent.changeText(
      screen.getByLabelText('Une note (facultatif)'),
      ' ma veilleuse ',
    )
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajouter une liaison' }),
    )
    await fireEvent.press(
      screen.getByRole('button', { name: 'Retirer la liaison 1' }),
    )
    expect(screen.getByText('Aucune liaison pour l’instant.')).toBeOnTheScreen()
    await fireEvent.press(checkButton())
    await waitFor(() =>
      expect(sentTo(calls, 'POST', checkPath)[0]?.body).toEqual({
        parts: [
          { id: 'B1', kind: 'battery', cell: 'AAA', count: 3 },
          { id: 'B2', kind: 'resistor', ohms: 4.7 },
          { id: 'B3', kind: 'board', pins: ['VIN', 'GND'], label: 'carte' },
        ],
        nets: [],
        build: 'breadboard',
        note: 'ma veilleuse',
      }),
    )
  },
)

itAcrossScreens(
  'needs the network: a check offline told, the diagram kept nowhere',
  async () => {
    const background = appState()
    const network = { online: true }
    circuitServer(() => {
      if (!network.online) throw new TypeError('Network request failed')
      return { body: problems }
    })
    await openCircuit()
    await describeLed()
    await fireEvent.changeText(
      screen.getAllByLabelText('Libellé (facultatif)')[1]!,
      'Veilleuse de Louve',
    )
    network.online = false
    await fireEvent.press(checkButton())
    expect(
      await screen.findByText('Impossible de joindre l’API.'),
    ).toBeOnTheScreen()
    network.online = true
    await fireEvent.press(checkButton())
    expect(
      await screen.findByRole('header', { name: 'Ce que l’outil a trouvé' }),
    ).toBeOnTheScreen()
    await background()
    await waitFor(() => expect(cacheText()).toContain('"profile"'))
    expect(cacheText()).not.toContain('Veilleuse de Louve')
    expect(cacheText()).not.toContain('led-no-resistor')
  },
)

itAcrossScreens(
  'tells any other refusal, and goes back to the inventory',
  async () => {
    circuitServer(apiError('TOO_MANY_ATTEMPTS', 429))
    await openCircuit()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ajouter une pièce' }),
    )
    await fireEvent.press(checkButton())
    expect(
      await screen.findByText(
        'Trop de tentatives. Attends un moment avant de réessayer.',
      ),
    ).toBeOnTheScreen()
    expect(screen.queryByText(/^Termine d’abord/)).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Inventaire de l’atelier' }),
    )
    expect(
      await screen.findByRole('button', { name: 'Vérifier mon schéma' }),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens('opens the simulators in the browser', async () => {
  circuitServer()
  await openCircuit()
  const circuitjs = screen.getByRole('button', {
    name: 'Ouvrir CircuitJS (site de Falstad)',
  })
  expect(circuitjs.props.accessibilityHint).toBe('Ouvre le navigateur')
  await fireEvent.press(circuitjs)
  expect(Linking.openURL).toHaveBeenCalledWith(circuitSimulators.circuitjs)
})

itAcrossScreens(
  'passes the accessibility audit and speaks English',
  async () => {
    circuitServer()
    await openCircuit()
    await describeLed()
    expect(inaccessibleControls().slice(1)).toEqual([])
    await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
    expect(
      await screen.findByText(new RegExp(circuitStopConduct.en)),
    ).toBeOnTheScreen()
    expect(
      screen.getByText('The tool checked the diagram, not your build.'),
    ).toBeOnTheScreen()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Check the diagram' }),
    )
    expect(
      await screen.findByText(/^LED1 has no resistor in series|^• LED1/),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'keeps the electronics apart from a search « circuit » of the bill',
  async () => {
    const board = item(6, { name: 'Plaque circuit imprimé', category: 'OTHER' })
    const { calls } = workshopServer([led, board])
    await render(<App server={server} retry={false} />)
    await openRobot()
    const field = screen.getByLabelText('Article de l’inventaire')
    await fireEvent(field, 'focus')
    await fireEvent.changeText(field, 'circuit')
    await waitFor(() =>
      expect(screen.queryByRole('radio', { name: /^LED rouge/ })).toBeNull(),
    )
    expect(
      new URL(sentTo(calls, 'GET', '/inventory').at(-1)!.url).searchParams.get(
        'search',
      ),
    ).toBe('circuit')
    // Back to the projects, then the check, its electronics not yet read.
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Inventaire de l’atelier' }),
    )
    const circuitOpen = await screen.findByRole('button', {
      name: 'Vérifier mon schéma',
    })
    const release = holdReplies('GET /inventory')
    await fireEvent.press(circuitOpen)
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Ajouter une pièce' }),
    )
    // The search of the bill is not taken for the electronics.
    expect(
      screen.queryByRole('radio', { name: /^Plaque circuit imprimé/ }),
    ).toBeNull()
    await release()
    expect(
      await screen.findByRole('radio', { name: led.name }),
    ).toBeOnTheScreen()
    expect(
      screen.queryByRole('radio', { name: /^Plaque circuit imprimé/ }),
    ).toBeNull()
  },
)
