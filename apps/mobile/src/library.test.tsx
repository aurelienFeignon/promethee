import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { maxArtifactBytes } from '@promethee/api-client'
import { App } from './App'
import {
  apiError,
  info,
  learning,
  mockApi,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
  homeReads,
} from './test/api'
import type { Sent } from './test/api'
import { appState } from './test/screen'
import { id } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

afterEach(() => jest.restoreAllMocks())

type Artifact = (typeof learning.artifacts.entries)[number]

const file = (n: number, fields: Partial<Artifact> = {}): Artifact => ({
  ...learning.artifacts.entries[0]!,
  id: id(n),
  filename: `piece-${n}.stl`,
  ...fields,
})

const uri = 'file:///cache/support.stl'

/** The system picker returns this file once. */
function pick(name: string, size: number | undefined = 2048) {
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
    canceled: false,
    assets: [{ name, size, uri, mimeType: 'model/stl', lastModified: 0 }],
  })
}

/** A server keeping the files of the workshop, 20 a page. */
function libraryServer(
  entries: Artifact[],
  overrides: Record<string, unknown> = {},
) {
  const state = { entries }
  const calls = mockApi({
    'GET /info': info,
    'GET /me': { body: profile },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /artifacts': ({ url }: Sent) => {
      const query = new URL(url).searchParams
      const page = Number(query.get('page'))
      const size = Number(query.get('size'))
      return {
        body: {
          entries: state.entries.slice((page - 1) * size, page * size),
          hasMore: state.entries.length > page * size,
        },
      }
    },
    [`GET ${uri}`]: { body: { size: 2048 } },
    'POST /artifacts': () => {
      const created = file(99, { filename: 'support.stl', size: 2048 })
      state.entries = [created, ...state.entries]
      return { status: 201, body: created }
    },
    ...overrides,
  } as Parameters<typeof mockApi>[0])
  return { calls, state }
}

async function openLibrary() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Bibliothèque' }),
  )
}

const chooseButton = (name = 'Aucun fichier choisi') =>
  screen.findByRole('button', { name: `Choisir un fichier · ${name}` })

it('lists the files of the workshop page by page', async () => {
  const entries = Array.from({ length: 21 }, (_, n) =>
    file(n + 1, { size: 1500, triangles: 1, uploadedBy: 'Papa' }),
  )
  const { calls } = libraryServer(entries)
  await openLibrary()
  expect(
    await screen.findByRole('header', { name: 'piece-1.stl' }),
  ).toBeOnTheScreen()
  expect(screen.getAllByText('2 Kio · 1 triangle')).toHaveLength(20)
  expect(screen.getAllByText('Déposé par Papa')).toHaveLength(20)
  expect(
    screen.getByText(
      'L’aperçu 3D et le téléchargement des fichiers se font sur le site.',
    ),
  ).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Page suivante' }))
  expect(
    await screen.findByRole('header', { name: 'piece-21.stl' }),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/artifacts').at(-1)!.url).toContain(
    'page=2&size=20',
  )
})

it('sends the 3D templates to the site, without a slug nor a value', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  libraryServer([])
  await openLibrary()
  expect(
    await screen.findByRole('header', { name: 'Gabarits à régler' }),
  ).toBeOnTheScreen()
  expect(
    screen.getByText(
      'Les gabarits 3D se règlent et se téléchargent sur le site, de préférence sur l’ordinateur de l’atelier, où se trouve le trancheur.',
    ),
  ).toBeOnTheScreen()
  const button = screen.getByRole('button', {
    name: 'Ouvrir les gabarits sur le site',
  })
  expect(button.props.accessibilityHint).toBe('Ouvre le navigateur')
  await fireEvent.press(button)
  expect(open).toHaveBeenCalledWith(`${server}/library`)
  await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
  expect(
    await screen.findByText(
      '3D templates are set and downloaded on the site, preferably on the workshop computer, where the slicer is.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('button', { name: 'Open the templates on the site' }),
  ).toBeOnTheScreen()
})

it('tells an empty library and reads it again in the foreground', async () => {
  const foreground = appState()
  const { calls, state } = libraryServer([])
  await openLibrary()
  expect(
    await screen.findByText('Aucun fichier STL dans l’atelier.'),
  ).toBeOnTheScreen()
  // The other account uploads a file meanwhile.
  state.entries = [file(1)]
  await foreground()
  expect(
    await screen.findByRole('header', { name: 'piece-1.stl' }),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', '/artifacts')).toHaveLength(2)
})

it('uploads a file chosen on the phone at the top of the first page', async () => {
  const { calls } = libraryServer([file(1)])
  await openLibrary()
  await screen.findByRole('header', { name: 'piece-1.stl' })
  const upload = screen.getByRole('button', { name: 'Déposer' })
  expect(upload).toBeDisabled()
  pick('support.stl')
  await fireEvent.press(await chooseButton())
  await fireEvent.press(await chooseButton('support.stl'))
  expect(screen.getByText('support.stl')).toBeOnTheScreen()
  await fireEvent.press(upload)
  expect(
    await screen.findByText('support.stl est déposé dans la bibliothèque.'),
  ).toBeOnTheScreen()
  const headers = screen
    .getAllByRole('header')
    .map((header) => header.props.children as unknown)
  expect(headers.indexOf('support.stl')).toBeLessThan(
    headers.indexOf('piece-1.stl'),
  )
  // As on the site, the page shown is read again.
  expect(sentTo(calls, 'GET', '/artifacts')).toHaveLength(2)
  expect(await chooseButton()).toBeEnabled()
  expect(screen.getByRole('button', { name: 'Déposer' })).toBeDisabled()
})

it('shows the list once an upload ends during its first read', async () => {
  let release = () => {}
  const slow = new Promise<void>((resolve) => (release = resolve))
  let reads = 0
  const { state } = libraryServer([file(1)])
  const route = (globalThis.fetch as jest.Mock).getMockImplementation()!
  // The first read of the list waits until the upload has ended.
  globalThis.fetch = jest.fn(async (input: unknown, init?: RequestInit) => {
    if (String(input).includes('/artifacts?') && ++reads === 1) await slow
    return route(input, init)
  }) as unknown as typeof fetch
  await openLibrary()
  expect(
    await screen.findByText('Chargement de la bibliothèque…'),
  ).toBeOnTheScreen()
  pick('support.stl')
  await fireEvent.press(await chooseButton())
  await fireEvent.press(await chooseButton('support.stl'))
  await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
  expect(
    await screen.findByText('support.stl est déposé dans la bibliothèque.'),
  ).toBeOnTheScreen()
  expect(state.entries).toHaveLength(2)
  await act(async () => release())
  expect(
    await screen.findByRole('header', { name: 'support.stl' }),
  ).toBeOnTheScreen()
  expect(screen.getByRole('header', { name: 'piece-1.stl' })).toBeOnTheScreen()
  expect(screen.queryByText('Chargement de la bibliothèque…')).toBeNull()
})

it('refuses a file too large before reading it', async () => {
  const { calls } = libraryServer([])
  await openLibrary()
  pick('enorme.stl', maxArtifactBytes + 1)
  await fireEvent.press(await chooseButton())
  await fireEvent.press(await chooseButton('enorme.stl'))
  await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
  expect(
    await screen.findByText('Le fichier dépasse la limite de 5 Mio.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'GET', uri)).toHaveLength(0)
  expect(sentTo(calls, 'POST', '/artifacts')).toHaveLength(0)
})

it('refuses a file that is not an STL, or that cannot be read', async () => {
  let readable = true
  const { calls } = libraryServer([], {
    [`GET ${uri}`]: () => {
      if (!readable) throw new Error('Unreadable')
      return { body: { size: 10 } }
    },
  })
  await openLibrary()
  pick('photo.jpg', undefined)
  await fireEvent.press(await chooseButton())
  await fireEvent.press(await chooseButton('photo.jpg'))
  await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
  expect(
    await screen.findByText('Choisis un fichier STL binaire valide.'),
  ).toBeOnTheScreen()

  readable = false
  pick('support.stl')
  await fireEvent.press(await chooseButton('photo.jpg'))
  await fireEvent.press(await chooseButton('support.stl'))
  expect(screen.queryByRole('alert')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
  expect(
    await screen.findByText('Choisis un fichier STL binaire valide.'),
  ).toBeOnTheScreen()
  expect(sentTo(calls, 'POST', '/artifacts')).toHaveLength(0)
})

it('tells an upload refused by the API, and a picker closed', async () => {
  libraryServer([], {
    'POST /artifacts': apiError('INVALID_ARTIFACT', 400),
  })
  await openLibrary()
  // Closing the picker, or a picker that fails, keeps the form as it was.
  await fireEvent.press(await chooseButton())
  jest
    .mocked(DocumentPicker.getDocumentAsync)
    .mockRejectedValueOnce(new Error('Busy'))
  await fireEvent.press(await chooseButton())
  expect(screen.getByRole('button', { name: 'Déposer' })).toBeDisabled()
  pick('cube.stl')
  await fireEvent.press(await chooseButton())
  await fireEvent.press(await chooseButton('cube.stl'))
  await fireEvent.press(screen.getByRole('button', { name: 'Déposer' }))
  expect(
    await screen.findByText('Choisis un fichier STL binaire valide.'),
  ).toBeOnTheScreen()
  // The file stays chosen, to try again.
  expect(await chooseButton('cube.stl')).toBeOnTheScreen()
})
