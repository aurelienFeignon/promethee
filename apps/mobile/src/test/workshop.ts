import { fireEvent, screen, within } from '@testing-library/react-native'
import type {
  InventoryItem,
  PlanProposal,
  PlanStep,
  ProjectMaterial,
} from '@promethee/api-client'
import { apiError, info, mockApi, profile, resume, homeReads } from './api'
import type { Sent } from './api'

/** Identifiers of the workshop fixtures, valid UUIDs. */
export const id = (n: number) =>
  `7c1e0b6a-4d2f-4a1b-9c3e-${String(n).padStart(12, '0')}`

const at = '2026-12-20T10:00:00.000Z'

/** Fixtures typed as the client parses them. */
export type Item = InventoryItem
export type Line = ProjectMaterial

export function item(n: number, fields: Partial<Item>): Item {
  return {
    id: id(n),
    name: `Article ${n}`,
    category: 'OTHER',
    unit: 'PIECE',
    quantity: 0,
    lowStockThreshold: null,
    lowStock: false,
    location: null,
    note: null,
    version: 1,
    createdAt: at,
    updatedAt: at,
    ...fields,
  }
}

/** Status of a line against the stock, as the API derives it. */
export function line(n: number, of: Item, quantity: number, version = 1): Line {
  const short = of.quantity < quantity
  const left = of.quantity - quantity
  return {
    id: id(n),
    item: of,
    quantity,
    note: null,
    version,
    status: short
      ? 'short'
      : of.lowStockThreshold !== null && left <= of.lowStockThreshold
        ? 'low'
        : 'ok',
    shortage: short ? quantity - of.quantity : 0,
  }
}

export const robot = {
  id: id(1),
  title: 'Construire notre robot',
  description: '',
  createdAt: at,
  createdBy: 'Papa',
}
export const projectPath = `/projects/${robot.id}`
export const materialsPath = `${projectPath}/materials`
export const proposalsPath = `${projectPath}/proposals`

/** A step of a plan, as the API computes it: « Je fais seul » by default. */
export const planStep = (
  n: number,
  fields: Partial<PlanStep> = {},
): PlanStep => ({
  id: id(n),
  title: `Étape ${n}`,
  description: null,
  phase: null,
  position: n,
  mode: 'SOLO',
  hazard: null,
  lesson: null,
  adultRequired: false,
  ...fields,
})

/** A proposal of the assistant waiting in the card « À valider ». */
export const planProposal = (
  n: number,
  steps: PlanStep[],
  projectId = robot.id,
): PlanProposal => ({
  id: id(n),
  projectId,
  author: 'Louve',
  createdAt: at,
  steps,
})

/** The response of a 409 with the newer state. */
export const conflict = (current: unknown) =>
  apiError('CONFLICT', 409, undefined, { current })

/**
 * A server keeping the inventory and the bill of the robot project. The
 * list filters as the API does; `overrides` replace any route.
 */
export function workshopServer(
  items: Item[],
  lines: Line[] = [],
  overrides: Record<string, unknown> = {},
) {
  const state = { items, lines }
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /projects': { body: { entries: [robot], hasMore: false } },
    [`GET ${projectPath}`]: { body: robot },
    [`GET ${projectPath}/tasks`]: { body: { tasks: [], assignees: [] } },
    [`GET ${proposalsPath}`]: { body: { proposals: [] } },
    [`GET ${materialsPath}`]: () => ({ body: { entries: state.lines } }),
    'GET /inventory': ({ url }: Sent) => {
      const query = new URL(url).searchParams
      const search = query.get('search')?.toLowerCase()
      const entries = state.items.filter(
        (entry) =>
          (!query.get('category') ||
            entry.category === query.get('category')) &&
          (query.get('lowStock') !== 'true' || entry.lowStock) &&
          (!search || entry.name.toLowerCase().includes(search)),
      )
      const page = Number(query.get('page'))
      return {
        body: {
          entries: entries.slice((page - 1) * 50, page * 50),
          hasMore: entries.length > page * 50,
        },
      }
    },
    'GET /inventory/:id': ({ path }: Sent) => {
      const found = state.items.find((entry) => path.endsWith(entry.id))
      return found ? { body: found } : apiError('NOT_FOUND', 404)
    },
    'POST /inventory': ({ body }: Sent) => {
      const created = item(99, body as Partial<Item>)
      state.items = [...state.items, created]
      return { status: 201, body: created }
    },
    ...overrides,
  } as Parameters<typeof mockApi>[0])
  return { calls, state }
}

/** Opens the inventory from home, by the projects. */
export async function openInventory() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Projets' }))
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Inventaire de l’atelier' }),
  )
}

/** Opens the robot project from home. */
export async function openRobot() {
  await fireEvent.press(await screen.findByRole('button', { name: 'Projets' }))
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Voir le projet · Construire notre robot',
    }),
  )
  await screen.findByRole('header', { name: 'Matériel' })
}

/** The card holding a header, up to the first ancestor with this button. */
export function cardOf(title: string, button: RegExp) {
  let node = screen.getByRole('header', { name: title }).parent
  while (node && !within(node).queryByRole('button', { name: button }))
    node = node.parent
  return within(node!)
}

/** Delay of the tests that walk across several screens. */
export const multiScreen = 20_000

/** A test that walks across several screens, with their delay. */
export const itAcrossScreens = (name: string, test: () => Promise<void>) =>
  it(name, test, multiScreen)
