// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Profile } from '@promethee/api-client'
import { CircuitCheckPage, netlistOf } from './CircuitCheckPage'
import {
  apiError,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'

// A diagram is typed field by field: the longest test types a dozen.
vi.setConfig({ testTimeout: 20_000 })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const child = { ...learner, assistant: null } as unknown as Profile
const ledItem = '00000000-0000-4000-8000-000000000007'
const at = '2026-12-24T10:00:00.000Z'
const stock = {
  body: {
    entries: [
      {
        id: ledItem,
        name: 'LED rouge 5 mm',
        category: 'ELECTRONICS',
        unit: 'PIECE',
        quantity: 1,
        lowStockThreshold: null,
        lowStock: false,
        location: null,
        note: null,
        version: 1,
        createdAt: at,
        updatedAt: at,
      },
    ],
    hasMore: false,
  },
}

const open = (language: 'fr' | 'en' = 'fr') =>
  renderWithProviders(<CircuitCheckPage profile={child} />, {
    route: '/workshop/circuit',
    language,
  })

/** Adds a part of `kind`, named `name`. */
async function addPart(kind: string, name: string) {
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter une pièce' }),
  )
  const index = screen.getAllByLabelText('Nom').length - 1
  await userEvent.selectOptions(
    screen.getAllByLabelText('Sorte de pièce')[index]!,
    kind,
  )
  const field = screen.getAllByLabelText('Nom')[index]!
  await userEvent.clear(field)
  await userEvent.type(field, name)
}

/** Adds a connection from `from` to `to`. */
async function link(from: string, to: string) {
  await userEvent.click(
    screen.getByRole('button', { name: 'Ajouter une liaison' }),
  )
  const index = screen.getAllByLabelText('De la broche').length - 1
  await userEvent.selectOptions(
    screen.getAllByLabelText('De la broche')[index]!,
    from,
  )
  await userEvent.selectOptions(
    screen.getAllByLabelText('À la broche')[index]!,
    to,
  )
}

/** The loop of the lesson: two AA cells, a resistor, a red LED. */
async function lessonLoop() {
  await addPart('battery', 'B1')
  await addPart('resistor', 'R1')
  await addPart('led', 'LED1')
  await link('B1.+', 'R1.1')
  await link('R1.2', 'LED1.anode')
  await link('LED1.cathode', 'B1.-')
}

describe('the page « Vérifier mon schéma »', () => {
  it('describes a diagram, checks it and shows the words « not your build »', async () => {
    const { calls } = mockApi({
      'GET /inventory': stock,
      'POST /circuits/check': {
        body: {
          verdict: 'warnings',
          refusals: [],
          issues: [
            {
              code: 'led-current-high',
              severity: 'warning',
              parts: ['LED1'],
              milliamps: 30.3,
              volts: 3,
            },
            {
              code: 'led-reversed',
              severity: 'problem',
              parts: ['LED2'],
            },
          ],
          materials: [
            {
              kind: 'led',
              parts: ['LED1'],
              itemId: ledItem,
              name: 'LED rouge 5 mm',
              unit: 'PIECE',
              required: 2,
              available: 1,
              shortage: 1,
              status: 'short',
            },
            {
              kind: 'resistor',
              parts: ['R1'],
              itemId: null,
              name: null,
              unit: null,
              required: 1,
              available: null,
              shortage: 0,
              status: 'not-linked',
            },
          ],
        },
      },
    })
    await open()
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Vérifier mon schéma',
      }),
    ).toBeTruthy()
    // The words stay on the page, before any result.
    expect(
      screen.getByText('L’outil a vérifié le schéma, pas ton montage.'),
    ).toBeTruthy()
    // So does the rule of the lessons if something heats.
    expect(
      screen.getByText(
        'Si une pièce, les piles ou leurs fils deviennent chauds, sentent bizarre ou fument, ou si une pile a coulé (poudre blanche, liquide, pile gonflée) : ne touche plus rien, éloigne-toi et appelle l’adulte. Le liquide d’une pile qui coule brûle la peau et les yeux. On s’arrête là pour aujourd’hui. Ce n’est jamais ta faute.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText(
        'L’atelier n’admet que des piles AA ou AAA marquées 1,5 V, dans un coupleur de quatre au plus (6 V), ou l’USB 5 V de l’ordinateur. Jamais de chargeur ni de prise de courant.',
      ),
    ).toBeTruthy()

    expect(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    ).toHaveProperty('disabled', true)
    const circuitjs = screen.getByRole('link', { name: /Ouvrir CircuitJS/ })
    expect(circuitjs.getAttribute('href')).toBe(
      'https://www.falstad.com/circuit/circuitjs.html',
    )
    expect(circuitjs.getAttribute('target')).toBe('_blank')
    expect(circuitjs.getAttribute('rel')).toContain('noopener')
    expect(
      screen
        .getByRole('link', { name: /Ouvrir MakeCode/ })
        .getAttribute('href'),
    ).toBe('https://makecode.microbit.org/')
    // Etching and milling are never offered, nor a mains supply.
    expect(screen.queryByRole('option', { name: /grav|frais/i })).toBeNull()
    await lessonLoop()
    expect(
      screen.getAllByRole('option', { name: 'USB 5 V de l’ordinateur' }),
    ).toHaveLength(3)
    expect(screen.queryByRole('option', { name: /secteur/i })).toBeNull()
    // A connection added by mistake, then removed.
    await link('B1.+', 'LED1.cathode')
    await userEvent.click(
      screen.getByRole('button', { name: 'Retirer la liaison 4' }),
    )
    expect(screen.getAllByLabelText('De la broche')).toHaveLength(3)
    await userEvent.selectOptions(
      screen.getAllByLabelText('Couleur')[0]!,
      'green',
    )
    await screen.findAllByRole('option', { name: 'LED rouge 5 mm' })
    await userEvent.selectOptions(
      screen.getAllByLabelText('Dans l’inventaire (facultatif)')[2]!,
      ledItem,
    )
    await userEvent.selectOptions(
      screen.getByLabelText('Comment tu le montes (facultatif)'),
      'breadboard',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
        parts: [
          { id: 'B1', kind: 'battery', cell: 'AA', count: 2 },
          { id: 'R1', kind: 'resistor', ohms: 330 },
          { id: 'LED1', kind: 'led', color: 'green', itemId: ledItem },
        ],
        nets: [
          { pins: ['B1.+', 'R1.1'] },
          { pins: ['B1.-', 'LED1.cathode'] },
          { pins: ['R1.2', 'LED1.anode'] },
        ],
        build: 'breadboard',
      }),
    )
    const result = await screen.findByRole('region', {
      name: 'Ce que l’outil a trouvé',
    })
    expect(
      within(result).getByText(
        'L’outil n’a pas trouvé d’erreur certaine, mais il ne peut pas tout trancher. Regarde chaque point avec ton adulte avant de brancher.',
      ),
    ).toBeTruthy()
    expect(
      within(result).getByText(/environ 30,3 mA, au-dessus de 15 mA/),
    ).toBeTruthy()
    expect(within(result).getByText(/LED2 est à l’envers/)).toBeTruthy()
    expect(within(result).getByText('il en manque 1')).toBeTruthy()
    expect(within(result).getByText('Résistance · R1')).toBeTruthy()
    expect(
      within(result).getByText('L’outil a vérifié le schéma, pas ton montage.'),
    ).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/c’est sûr|sans danger/i)
  })

  it('gives the fixed answer of a refusal, with the lesson, no blame', async () => {
    mockApi({
      'GET /inventory': stock,
      'POST /circuits/check': {
        body: {
          verdict: 'refused',
          refusals: [
            { code: 'li-ion', part: 'B1' },
            { code: 'mains-voltage', part: null },
            { code: 'several-sources', part: 'B1' },
            { code: 'several-sources', part: 'U1' },
          ],
          issues: [],
          materials: [],
        },
      },
    })
    await open()
    await addPart('battery', 'B1')
    await userEvent.selectOptions(
      screen.getByLabelText('Sorte de piles'),
      'other',
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    const refused = await screen.findByRole('region', {
      name: 'À montrer à ton adulte',
    })
    expect(
      within(refused).getByText(
        /Ce schéma utilise une batterie au lithium nue \(Li-ion, 18650\), le courant de la prise ou du secteur \(230 V\) et plusieurs sources à la fois\. .*pas une erreur de ta part\. Si c’est déjà monté ou branché, ne touche plus rien, éloigne-toi et appelle ton adulte\./,
      ),
    ).toBeTruthy()
    // Which sources, when there are several.
    expect(
      within(refused).getByText(
        'Il y a plusieurs sources : B1, U1. L’atelier garde une seule source par montage : un coupleur de piles AA ou AAA, ou l’USB 5 V. Dans les leçons, on débranche les piles avant de brancher le câble USB. Choisis-en une avec ton adulte.',
      ),
    ).toBeTruthy()
    expect(
      within(refused)
        .getByRole('link', {
          name: 'Ouvrir la leçon « Orienter une LED en simulation »',
        })
        .getAttribute('href'),
    ).toBe('/paths/electronics/modules/first-circuits/lessons/led-polarity')
    expect(
      screen.getByText('L’outil a vérifié le schéma, pas ton montage.'),
    ).toBeTruthy()
  })

  it('sends a child to the lesson, or says the age, on a 409', async () => {
    mockApi({
      'GET /inventory': stock,
      'POST /circuits/check': apiError('LESSON_REQUIRED', 409, {
        missing: 'run-on-batteries',
        path: '/paths/microbit-night-light/modules/get-to-know-the-board/lessons/run-on-batteries',
      }),
    })
    await open()
    await addPart('led', 'LED1')
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    expect(
      await screen.findByText(
        /Termine d’abord avec ton adulte les leçons « Orienter une LED en simulation », « Les règles de sécurité électrique » et « Faire marcher la carte sur piles », et réussis leur quiz/,
      ),
    ).toBeTruthy()
    expect(
      screen
        .getByRole('link', { name: 'Ouvrir la leçon qui manque' })
        .getAttribute('href'),
    ).toBe(
      '/paths/microbit-night-light/modules/get-to-know-the-board/lessons/run-on-batteries',
    )
    cleanup()
    mockApi({
      'GET /inventory': apiError('FORBIDDEN', 403),
      'POST /circuits/check': apiError('TOO_YOUNG', 409, { minAge: 11 }),
    })
    await open('en')
    await userEvent.click(screen.getByRole('button', { name: 'Add a part' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Check the diagram' }),
    )
    expect(
      await screen.findByText(
        'The check of a diagram is meant for ages 11 and up. You can talk about it with your adult.',
      ),
    ).toBeTruthy()
    expect(
      screen.getByText('The tool checked the diagram, not your build.'),
    ).toBeTruthy()
  })

  it('names an error of the API, and a diagram it cannot send', async () => {
    const { calls } = mockApi({
      'GET /inventory': stock,
      'POST /circuits/check': apiError('TOO_MANY_ATTEMPTS', 429),
    })
    await open()
    await addPart('resistor', 'R1')
    await addPart('resistor', 'R1')
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    expect(
      (await screen.findAllByText('Ce nom est déjà pris par une autre pièce.'))
        .length,
    ).toBeGreaterThan(0)
    expect(await screen.findByRole('alert')).toBeTruthy()
    const names = screen.getAllByLabelText('Nom')
    await userEvent.clear(names[1]!)
    await userEvent.type(names[1]!, '2R')
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    expect(await screen.findByText(/Une lettre, puis 11 lettres/)).toBeTruthy()
    await userEvent.clear(names[1]!)
    await userEvent.type(names[1]!, 'R2')
    await userEvent.clear(screen.getAllByLabelText('Valeur (Ω)')[1]!)
    await userEvent.type(screen.getAllByLabelText('Valeur (Ω)')[1]!, 'abc')
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    expect(
      await screen.findByText(
        'Le schéma n’est pas complet : vérifie les noms, les valeurs et les liaisons.',
      ),
    ).toBeTruthy()
    expect(calls.some(({ method }) => method === 'POST')).toBe(false)
    await userEvent.clear(screen.getAllByLabelText('Valeur (Ω)')[1]!)
    await userEvent.type(screen.getAllByLabelText('Valeur (Ω)')[1]!, '4,7')
    await userEvent.click(screen.getByRole('button', { name: 'Retirer R1' }))
    await userEvent.click(
      screen.getByRole('button', { name: 'Vérifier le schéma' }),
    )
    await waitFor(() =>
      expect(calls.find(({ method }) => method === 'POST')?.body).toEqual({
        parts: [{ id: 'R2', kind: 'resistor', ohms: 4.7 }],
        nets: [],
      }),
    )
    expect(await screen.findByText(/Trop de tentatives/)).toBeTruthy()
  })
})

describe('the netlist of the form', () => {
  const row = (id: string, kind: string, more = {}) => ({
    id,
    kind,
    cell: 'AA',
    count: '3',
    ohms: '220',
    color: 'red',
    pins: '',
    label: '',
    itemId: '',
    ...more,
  })

  it('joins the connections sharing a pin into one point', () => {
    expect(
      netlistOf({
        parts: [
          row('MB1', 'microbit'),
          row('C1', 'board', { pins: 'VIN, GND, ,D2', label: ' carte ' }),
          row('BZ1', 'buzzer'),
          row('S1', 'switch'),
        ] as never,
        links: [
          { from: 'MB1.GND', to: 'BZ1.-' },
          { from: 'BZ1.-', to: 'C1.GND' },
          { from: 'MB1.P0', to: 'BZ1.+' },
          // A connection to itself, unknown or half made, is dropped.
          { from: 'S1.1', to: 'S1.1' },
          { from: 'S1.1', to: 'X9.1' },
          { from: '', to: 'S1.2' },
        ],
        build: '',
        note: '  une note  ',
      }),
    ).toEqual({
      parts: [
        { id: 'MB1', kind: 'microbit' },
        { id: 'C1', kind: 'board', pins: ['VIN', 'GND', 'D2'], label: 'carte' },
        { id: 'BZ1', kind: 'buzzer' },
        { id: 'S1', kind: 'switch' },
      ],
      nets: [
        { pins: ['MB1.GND', 'C1.GND', 'BZ1.-'] },
        { pins: ['MB1.P0', 'BZ1.+'] },
      ],
      note: 'une note',
    })
  })
})
