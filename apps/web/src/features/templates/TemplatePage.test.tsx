// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MeshCheck, Profile } from '@promethee/api-client'
import { TemplatePage } from './TemplatePage'
import { RenderError } from './renderClient'
import type { RenderResult } from './openscad'
import {
  apiError,
  deferred,
  learner,
  mockApi,
  parent,
  renderWithProviders,
} from '../../test/render'
import { artifact } from '../../test/library-fixtures'

const render = vi.hoisted(() => ({
  next: vi.fn<() => Promise<RenderResult>>(),
  requests: [] as { scad: string; defines: string[] }[],
}))
vi.mock('./renderClient', async (actual) => ({
  ...(await actual<typeof import('./renderClient')>()),
  renderInWorker: (request: { scad: string; defines: string[] }) => {
    render.requests.push(request)
    return render.next()
  },
}))

beforeEach(() => {
  render.requests.length = 0
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => 'blob:part'),
      revokeObjectURL: vi.fn(),
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  render.next.mockReset()
})

const child = { ...learner, assistant: null } as unknown as Profile
const adult = { ...parent, assistant: null } as unknown as Profile

/** A binary STL of one triangle, as the worker would hand it. */
function stl() {
  const bytes = new Uint8Array(134)
  const view = new DataView(bytes.buffer)
  view.setUint32(80, 1, true)
  ;[0, 0, 0, 40, 0, 0, 0, 25, 5].forEach((value, index) =>
    view.setFloat32(96 + index * 4, value, true),
  )
  return bytes
}

const rendered = (check: MeshCheck): RenderResult => ({
  ok: true,
  stl: stl(),
  check,
  renderMs: 412,
})

const open = (slug: string, profile = child, query = '') =>
  renderWithProviders(<TemplatePage profile={profile} />, {
    route: `/library/templates/${slug}${query}`,
    path: '/library/templates/:templateSlug',
  })

const field = (name: RegExp) =>
  screen.getByRole('textbox', { name }) as HTMLInputElement
const renderButton = () =>
  screen.getByRole('button', { name: 'Lancer le rendu' }) as HTMLButtonElement

it('shows the sheet in its order: safety first, then again before the slicer and the download', async () => {
  mockApi({})
  await open('box-with-lid')
  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Boîte avec couvercle à emboîter',
    }),
  ).toBeTruthy()
  expect(screen.getByText('Dès 10 ans')).toBeTruthy()
  const headings = screen
    .getAllByRole('heading', { level: 2 })
    .map(({ textContent }) => textContent)
  expect(headings).toEqual([
    'Ce que tu apprends',
    'Sécurité : à lire avec ton adulte avant de régler',
    'Les réglages',
    'Sens d’impression',
    'Sécurité : on relit avant le trancheur',
    'Questions à se poser dans OrcaSlicer',
    'Pour l’adulte',
    'Sécurité : on relit avant de télécharger',
  ])
  expect(
    screen.getByText(
      'Ce sont des questions, pas un verdict : réponds-y avec ton adulte.',
    ),
  ).toBeTruthy()
  expect(
    screen
      .getByRole('link', {
        name: 'Sources et licences d’OpenSCAD et de manifold-3d',
      })
      .getAttribute('href'),
  ).toBe('/help/about')
  expect(document.title).toBe('Boîte avec couvercle à emboîter')
  // Nothing renders by itself.
  expect(render.requests).toEqual([])
})

it('refuses the physical bounds, the steps and the rule, never corrects them', async () => {
  mockApi({})
  const user = userEvent.setup()
  await open('phone-stand')
  const lip = field(/Hauteur du rebord/)
  await user.clear(lip)
  await user.type(lip, '30')
  expect(
    screen.getByText('Au plus 20 mm : le gabarit refuse plus.'),
  ).toBeTruthy()
  expect(renderButton().disabled).toBe(true)
  await user.clear(lip)
  await user.type(lip, '4')
  expect(
    screen.getByText('Au moins 5 mm : le gabarit refuse moins.'),
  ).toBeTruthy()
  await user.clear(lip)
  await user.type(lip, '6')
  expect(
    screen.getByText(
      'Rebord trop bas pour ce téléphone à cet angle : mets au moins 8 mm, ou choisis un angle plus droit.',
    ),
  ).toBeTruthy()
  await user.clear(lip)
  await user.type(lip, '8,5')
  expect(screen.getByText('Choisis une valeur par pas de 1 mm.')).toBeTruthy()
  await user.clear(lip)
  await user.type(lip, 'dix')
  expect(screen.getByText('Écris un nombre.')).toBeTruthy()
  expect(lip.value).toBe('dix')
  await user.clear(lip)
  await user.type(lip, '8')
  expect(renderButton().disabled).toBe(false)
})

it('prefills the values of the assistant, unchecked, and renders only on demand', async () => {
  mockApi({})
  const user = userEvent.setup()
  render.next.mockResolvedValue(
    rendered({ ok: true, triangles: 1032, size: [158, 49, 38] }),
  )
  await open('box-with-lid', child, '?inner_length=70&wall=9&colour=red')
  expect(
    screen.getByText(
      'Valeurs proposées par l’assistant. Rien n’est vérifié : lis chaque valeur et change-la si besoin avant de lancer le rendu.',
    ),
  ).toBeTruthy()
  expect(field(/Longueur intérieure/).value).toBe('70')
  // A value out of bounds stays, refused.
  expect(field(/des parois/).value).toBe('9')
  expect(renderButton().disabled).toBe(true)
  await user.clear(field(/des parois/))
  await user.type(field(/des parois/), '2.4')
  await user.click(renderButton())
  expect(render.requests).toHaveLength(1)
  expect(render.requests[0]!.defines).toEqual([
    '-D',
    'inner_length=70',
    '-D',
    'inner_width=40',
    '-D',
    'inner_height=25',
    '-D',
    'wall=2.4',
    '-D',
    'clearance=0.3',
  ])
  expect(render.requests[0]!.scad).toContain('module lid()')
  expect(
    await screen.findByText(
      'Taille 158 × 49 × 38 mm : dans le plateau de 256 × 256 × 256 mm.',
    ),
  ).toBeTruthy()
  expect(
    screen.getByText('Maillage fermé : contrôlé par manifold-3d.'),
  ).toBeTruthy()
  expect(screen.getByText('Rendu en 412 ms.')).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Télécharger box-with-lid.stl' })
      .getAttribute('href'),
  ).toBe('blob:part')
  // The safety block comes back before the download.
  const safety = screen.getByRole('heading', {
    name: 'Sécurité : on relit avant de télécharger',
  })
  expect(
    safety.compareDocumentPosition(
      screen.getByRole('link', { name: 'Télécharger box-with-lid.stl' }),
    ) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy()
  // A new value leaves the render behind.
  await user.type(field(/des parois/), '0')
  expect(screen.queryByRole('link', { name: /Télécharger/ })).toBeNull()
})

it('asks the parent code past the age bounds, and shows the note', async () => {
  const user = userEvent.setup()
  const api = mockApi({
    'POST /me/parent-code/check': ({ body }) =>
      (body as { code: string }).code === '735102'
        ? { status: 204 }
        : apiError('PARENT_CODE_INVALID', 400),
  })
  await open('box-with-lid')
  await user.clear(field(/Longueur intérieure/))
  await user.type(field(/Longueur intérieure/), '95')
  expect(
    screen.getByText('Au-delà de 80 mm, ton adulte confirme.'),
  ).toBeTruthy()
  const notice = screen.getByRole('alert', { name: 'Au-delà des bornes d’âge' })
  expect(within(notice).getAllByText(/./).length).toBeGreaterThan(2)
  expect(renderButton().disabled).toBe(true)
  const code = within(notice).getByLabelText('Code parent')
  await user.type(code, '111111')
  await user.click(within(notice).getByRole('button', { name: 'Confirmer' }))
  expect(
    await within(notice).findByText(
      'Ce code parent n’est pas le bon. Ton adulte peut réessayer.',
    ),
  ).toBeTruthy()
  await user.type(within(notice).getByLabelText('Code parent'), '735102')
  await user.click(within(notice).getByRole('button', { name: 'Confirmer' }))
  expect(
    await screen.findByText('Réglages confirmés par l’adulte pour cette page.'),
  ).toBeTruthy()
  expect(renderButton().disabled).toBe(false)
  expect(api.calls.map(({ path }) => path)).toEqual([
    '/me/parent-code/check',
    '/me/parent-code/check',
  ])
  // Another value asks again.
  await user.type(field(/Longueur intérieure/), '0')
  expect(
    screen.getByText('Au plus 110 mm : le gabarit refuse plus.'),
  ).toBeTruthy()
})

it('lets the adult confirm on its own account', async () => {
  mockApi({})
  const user = userEvent.setup()
  await open('phone-stand', adult, '?stand_width=90')
  expect(renderButton().disabled).toBe(true)
  await user.click(
    screen.getByRole('checkbox', {
      name: 'Je suis l’adulte : je confirme ces réglages.',
    }),
  )
  expect(renderButton().disabled).toBe(false)
})

it('shows what OpenSCAD refused, and the checks that block the part', async () => {
  mockApi({})
  const user = userEvent.setup()
  await open('phone-stand')
  render.next.mockResolvedValueOnce({
    ok: false,
    messages: ['ERROR: Assertion failed: "Rebord trop bas"'],
  })
  await user.click(renderButton())
  expect(
    await screen.findByText('Le gabarit a refusé ces réglages :'),
  ).toBeTruthy()
  expect(
    screen.getByText('ERROR: Assertion failed: "Rebord trop bas"'),
  ).toBeTruthy()
  for (const [check, text] of [
    [
      { ok: false, code: 'NOT_MANIFOLD', reason: 'NotManifold' },
      'Le maillage n’est pas fermé : la pièce ne peut pas être imprimée telle quelle.',
    ],
    [
      { ok: false, code: 'OUT_OF_BED', size: [300, 20, 20] },
      'La pièce mesure 300 × 20 × 20 mm : elle dépasse le plateau.',
    ],
    [
      { ok: false, code: 'TOO_MANY_TRIANGLES' },
      'Le fichier produit n’a pas pu être contrôlé.',
    ],
  ] as const) {
    render.next.mockResolvedValueOnce(rendered(check as never))
    await user.click(renderButton())
    expect(await screen.findByText(text)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Télécharger/ })).toBeNull()
  }
  render.next.mockRejectedValueOnce(new RenderError('RENDER_TIMEOUT'))
  await user.click(renderButton())
  expect(
    await screen.findByText('Le rendu a pris trop de temps : il est arrêté.'),
  ).toBeTruthy()
  render.next.mockRejectedValueOnce(new Error('no worker'))
  await user.click(renderButton())
  expect(
    await screen.findByText(
      'Le rendu n’a pas pu se faire dans ce navigateur. Réessaie, ou demande à ton adulte.',
    ),
  ).toBeTruthy()
})

it('uploads the part to the library, marked with its template', async () => {
  const user = userEvent.setup()
  const reply = deferred<{ status: number; body: unknown }>()
  const api = mockApi({ 'POST /artifacts': () => reply.promise })
  render.next.mockResolvedValue(
    rendered({ ok: true, triangles: 304, size: [74.69, 85.57, 70] }),
  )
  await open('phone-stand')
  await user.click(renderButton())
  await user.click(
    await screen.findByRole('button', { name: 'Déposer dans la bibliothèque' }),
  )
  expect(screen.getByRole('button', { name: 'Dépôt en cours…' })).toBeTruthy()
  reply.resolve({
    status: 201,
    body: artifact(1, { filename: 'phone-stand.stl', size: 134, triangles: 1 }),
  })
  expect(
    await screen.findByText(/« phone-stand\.stl » est dans la bibliothèque\./),
  ).toBeTruthy()
  const headers = new Headers(api.fetchMock.mock.calls[0]![1]!.headers)
  expect(headers.get('X-Artifact-Template')).toBe('phone-stand')
  expect(headers.get('X-Artifact-Name')).toBe('phone-stand.stl')
})

it('tells a refused upload, and offers none without the right', async () => {
  const user = userEvent.setup()
  mockApi({ 'POST /artifacts': apiError('MESH_NOT_MANIFOLD', 400) })
  render.next.mockResolvedValue(
    rendered({ ok: true, triangles: 304, size: [74.69, 85.57, 70] }),
  )
  await open('phone-stand')
  await user.click(renderButton())
  await user.click(
    await screen.findByRole('button', { name: 'Déposer dans la bibliothèque' }),
  )
  expect(
    await screen.findByText(
      'Le maillage n’est pas fermé : la pièce ne peut pas être déposée. Fais un nouveau rendu du gabarit.',
    ),
  ).toBeTruthy()
  cleanup()
  await open('phone-stand', {
    ...child,
    privileges: child.privileges.filter((code) => code !== 'library.upload'),
  })
  await user.click(renderButton())
  await waitFor(() =>
    expect(screen.getByRole('link', { name: /Télécharger/ })).toBeTruthy(),
  )
  expect(screen.queryByRole('button', { name: /Déposer/ })).toBeNull()
})

it('says when a template does not exist', async () => {
  mockApi({})
  await open('text-keychain')
  expect(screen.getByText('Ce gabarit n’existe pas.')).toBeTruthy()
  expect(
    screen
      .getByRole('link', { name: 'Retour à la bibliothèque' })
      .getAttribute('href'),
  ).toBe('/library')
})

it('speaks English too', async () => {
  mockApi({})
  await renderWithProviders(<TemplatePage profile={child} />, {
    route: '/library/templates/phone-stand',
    path: '/library/templates/:templateSlug',
    language: 'en',
  })
  expect(
    screen.getByRole('heading', { level: 1, name: 'Phone stand' }),
  ).toBeTruthy()
  expect(screen.getByRole('textbox', { name: 'Tilt (°)' })).toBeTruthy()
})
