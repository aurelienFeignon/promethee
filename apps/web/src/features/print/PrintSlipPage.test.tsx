// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Profile } from '@promethee/api-client'
import { PrintSlipPage } from './PrintSlipPage'
import {
  apiError,
  learner,
  mockApi,
  parent,
  renderWithProviders,
} from '../../test/render'
import { artifact, uuid } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const child = { ...learner, assistant: null } as unknown as Profile
const adult = { ...parent, assistant: null } as unknown as Profile
const file = artifact(1, { filename: 'support.stl' })
const slipPath = `GET /artifacts/${file.id}/print-slip`
const launchPath = `POST /artifacts/${file.id}/print-launches`
const passed = {
  body: {
    artifact: file,
    check: { ok: true, triangles: 12, size: [40, 25, 5] },
  },
}
const entry = {
  id: uuid(9),
  filename: 'support.stl',
  adult: 'Papa',
  at: '2026-12-25T10:00:00.000Z',
}

const kid = (suffix: number, displayName: string) => ({
  id: uuid(100 + suffix),
  displayName,
  username: `kid-${suffix}`,
  age: 12,
  autonomyAllowed: true,
  guardians: [],
  privileges: [],
  blocks: [],
  assistant: null,
})

const open = (profile: Profile, language: 'fr' | 'en' = 'fr') =>
  renderWithProviders(<PrintSlipPage profile={profile} />, {
    route: `/library/${file.id}/print`,
    path: '/library/:artifactId/print',
    language,
  })

it('shows the checks, the settings, the adult, the checklist, then the USB stick', async () => {
  mockApi({ [slipPath]: passed })
  await open(child)
  expect(
    await screen.findByRole('heading', { level: 1, name: 'support.stl' }),
  ).toBeTruthy()
  expect(
    screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
  ).toEqual([
    'Les deux contrôles bloquants de l’atelier',
    'Les quatre réglages des leçons',
    'Le rôle de l’adulte',
    'Check-list à suivre avec ton adulte',
    'Par clé USB',
    'Qui a lancé l’impression ?',
  ])
  expect(
    screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent),
  ).toEqual([
    'Les profils',
    'La hauteur de couche',
    'Le remplissage',
    'Les supports et la bordure',
    'Avant de lancer',
    'Pendant',
    'Si quelque chose ne va pas : on arrête',
    'Après',
  ])
  expect(
    screen.getByText(
      'Taille 40 × 25 × 5 mm : dans le plateau de 256 × 256 × 256 mm.',
    ),
  ).toBeTruthy()
  // The label of the export is written as code, to check on the screen.
  expect(screen.getByText('Exporter le fichier G-code').tagName).toBe('CODE')
  expect(
    screen.getByText(
      'C’est l’adulte qui lance l’impression, sur l’écran de la machine. Toi, tu regardes.',
    ),
  ).toBeTruthy()
  // The list of a quote stays a list.
  expect(screen.getByText(/^échantillon ou bobine Elegoo RFID/).tagName).toBe(
    'LI',
  )
  expect(document.title).toBe('Bon d’impression · support.stl')
})

it('prints the slip with the browser', async () => {
  mockApi({ [slipPath]: passed })
  const print = vi.fn()
  vi.stubGlobal('print', print)
  await open(adult)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Imprimer le bon' }),
  )
  expect(print).toHaveBeenCalledOnce()
  expect(
    screen.getByRole('heading', { name: 'Check-list à suivre avec l’enfant' }),
  ).toBeTruthy()
})

it('reads in English too', async () => {
  mockApi({ [slipPath]: passed })
  await open(child, 'en')
  expect(
    await screen.findByRole('heading', {
      name: 'The four settings of the lessons',
    }),
  ).toBeTruthy()
  expect(
    screen.getByRole('heading', { name: 'If something goes wrong: we stop' }),
  ).toBeTruthy()
  expect(screen.getByText('Export G-code file').tagName).toBe('CODE')
})

it('sends a child to the first missing lesson', async () => {
  mockApi({
    [slipPath]: apiError('LESSON_REQUIRED', 409, {
      missing: 'start,slicing',
      path: '/paths/my-first-print/modules/meet-the-machine/lessons/start-and-watch',
    }),
  })
  await open(child)
  expect(
    await screen.findByText(/les règles de l’atelier, le lancement/),
  ).toBeTruthy()
  const link = screen.getByRole('link', { name: 'Ouvrir la leçon' })
  expect(link.getAttribute('href')).toBe(
    '/paths/my-first-print/modules/meet-the-machine/lessons/start-and-watch',
  )
  expect(screen.queryByText('Par clé USB')).toBeNull()
  cleanup()
  // Only a page of the lessons asked: none other is linked.
  mockApi({
    [slipPath]: apiError('LESSON_REQUIRED', 409, {
      path: 'https://example.com/',
    }),
  })
  await open(child)
  expect(
    await screen.findByText(/les règles de l’atelier, le lancement/),
  ).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Ouvrir la leçon' })).toBeNull()
})

it('gives no slip for a file that fails a check', async () => {
  const failed = (check: object) => ({ body: { artifact: file, check } })
  mockApi({
    [slipPath]: failed({
      ok: false,
      code: 'NOT_MANIFOLD',
      reason: 'NotManifold',
    }),
  })
  await open(child)
  expect(await screen.findByText(/Le maillage n’est pas fermé/)).toBeTruthy()
  expect(screen.queryByText('Par clé USB')).toBeNull()
  cleanup()
  mockApi({
    [slipPath]: failed({ ok: false, code: 'OUT_OF_BED', size: [300, 20, 20] }),
  })
  await open(child)
  expect(
    await screen.findByText(
      'La pièce mesure 300 × 20 × 20 mm : elle dépasse le plateau. Ce n’est pas ta faute : montre-la à ton adulte.',
    ),
  ).toBeTruthy()
  cleanup()
  mockApi({ [slipPath]: failed({ ok: false, code: 'INVALID_STL' }) })
  await open(child)
  expect(
    await screen.findByText(
      'Le fichier n’a pas pu être contrôlé : pas de bon d’impression pour lui.',
    ),
  ).toBeTruthy()
})

it('shows the error of a slip that does not load, and retries it', async () => {
  let tries = 0
  mockApi({
    [slipPath]: () =>
      ++tries === 1 ? apiError('DATABASE_UNAVAILABLE', 503) : passed,
  })
  await open(child)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await screen.findByRole('heading', { level: 1, name: 'support.stl' }),
  ).toBeTruthy()
  cleanup()
  mockApi({ [slipPath]: apiError('NOT_FOUND', 404) })
  await open(child)
  expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Retour à la bibliothèque' }),
  ).toBeTruthy()
})

it('takes the parent code on the child’s account to note the start', async () => {
  const { calls } = mockApi({
    [slipPath]: passed,
    [launchPath]: ({ body }) =>
      (body as { parentCode: string }).parentCode === '735102'
        ? { status: 201, body: entry }
        : apiError('PARENT_CODE_INVALID', 400),
  })
  await open(child)
  const record = await screen.findByRole('button', {
    name: 'Noter dans le journal',
  })
  expect((record as HTMLButtonElement).disabled).toBe(true)
  const code = screen.getByLabelText('Code parent')
  await userEvent.type(code, '000000')
  await userEvent.click(record)
  expect(
    await screen.findByText(
      'Ce code parent n’est pas le bon. Ton adulte peut réessayer.',
    ),
  ).toBeTruthy()
  await userEvent.type(code, '735102')
  await userEvent.click(record)
  expect(
    await screen.findByText(
      'Noté dans le journal : Papa a lancé l’impression de « support.stl ».',
    ),
  ).toBeTruthy()
  expect(calls.filter(({ path }) => path.endsWith('/print-launches'))).toEqual([
    expect.objectContaining({
      body: { launched: true, parentCode: '000000' },
    }),
    expect.objectContaining({
      body: { launched: true, parentCode: '735102' },
    }),
  ])
})

it('takes a tick of the adult, for the child it chooses', async () => {
  const { calls } = mockApi({
    [slipPath]: passed,
    'GET /children': { body: [kid(1, 'Louve'), kid(2, 'Loup')] },
    [launchPath]: { status: 201, body: entry },
  })
  await open(adult)
  const select = await screen.findByLabelText('Enfant')
  await userEvent.selectOptions(select, 'Loup')
  const record = screen.getByRole('button', { name: 'Noter dans le journal' })
  expect((record as HTMLButtonElement).disabled).toBe(true)
  await userEvent.click(
    screen.getByRole('checkbox', {
      name: 'Je suis l’adulte : j’ai lancé l’impression sur l’écran de la machine.',
    }),
  )
  await userEvent.click(record)
  await waitFor(() =>
    expect(calls.at(-1)).toMatchObject({
      path: `/artifacts/${file.id}/print-launches`,
      body: { launched: true, childId: uuid(102) },
    }),
  )
})

it('retries the children of the adult', async () => {
  let tries = 0
  mockApi({
    [slipPath]: passed,
    'GET /children': () =>
      ++tries === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: [kid(1, 'Louve')] },
  })
  await open(adult)
  await userEvent.click(
    await screen.findByRole('button', { name: 'Réessayer' }),
  )
  expect(
    await screen.findByRole('checkbox', {
      name: 'Je suis l’adulte : j’ai lancé l’impression sur l’écran de la machine.',
    }),
  ).toBeTruthy()
  // A single child needs no list.
  expect(screen.queryByLabelText('Enfant')).toBeNull()
})

it('tells an adult without a child that there is nothing to note', async () => {
  mockApi({ [slipPath]: passed, 'GET /children': { body: [] } })
  await open(adult)
  expect(
    await screen.findByText(
      'Aucun enfant n’est lié à ton compte : rien à noter.',
    ),
  ).toBeTruthy()
  expect(screen.queryByRole('checkbox')).toBeNull()
})
