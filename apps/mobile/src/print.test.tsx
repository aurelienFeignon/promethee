import { Linking, Share } from 'react-native'
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native'
import { MutationCache, QueryCache } from '@tanstack/react-query'
import { printLessonPaths } from '@promethee/api-client'
import { printSlipSheet } from '@promethee/api-client/print-slip-sheet'
import { App } from './App'
import {
  apiError,
  homeReads,
  info,
  learning,
  mockApi,
  parentProfile,
  profile,
  resume,
  secureStore,
  sentTo,
  server,
  storeSession,
} from './test/api'
import type { Reply, Sent } from './test/api'
import { inaccessibleControls } from './test/a11y'
import { cacheText } from './test/assistant'
import { appState, pullToRefresh } from './test/screen'
import { id, itAcrossScreens } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
  // The mock of React Native outlives `restoreAllMocks`: its calls too.
  jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined)
})

afterEach(() => jest.restoreAllMocks())

const file = learning.artifacts.entries[0]!
const slipPath = `/artifacts/${file.id}/print-slip`
const launchPath = `/artifacts/${file.id}/print-launches`
const passed = {
  artifact: file,
  check: { ok: true, triangles: 12, size: [40, 25, 5] },
}
const parentCode = '24681357'
const [firstLesson] = printLessonPaths
/** The first quote of each setting, as reviewed in the lessons. */
const layerHeight = printSlipSheet.settings[1]!.quotes[0]!.fr
const usb = printSlipSheet.usb[0]!.fr

/**
 * A library server with the slip of its file. `gate` closes the slip on a
 * child whose lessons are not done or whose quiz is not passed, as the
 * API's lesson gate does.
 */
function slipServer({
  me = profile,
  slip = { body: passed } as Reply | ((sent: Sent) => Reply),
  routes = {},
}: {
  me?: object
  slip?: Reply | ((sent: Sent) => Reply)
  routes?: Record<string, unknown>
} = {}) {
  return mockApi({
    'GET /info': info,
    'GET /me': { body: me },
    ...homeReads,
    'GET /me/resume': resume,
    'GET /artifacts': { body: learning.artifacts },
    [`GET ${slipPath}`]: slip,
    [`POST ${launchPath}`]: {
      status: 201,
      body: {
        id: id(70),
        filename: file.filename,
        adult: 'Papa',
        at: '2026-12-27T10:00:00.000Z',
      },
    },
    ...routes,
  } as Parameters<typeof mockApi>[0])
}

async function openSlip() {
  await render(<App server={server} retry={false} />)
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Bibliothèque' }),
  )
  await fireEvent.press(
    await screen.findByRole('button', {
      name: 'Préparer l’impression de plaque.stl',
    }),
  )
}

const shareButton = () =>
  screen.findByRole('button', { name: 'Partager le bon' })

itAcrossScreens(
  'shows the slip of a checked file, its settings and safety word for word',
  async () => {
    slipServer()
    await openSlip()
    expect(
      await screen.findByRole('header', { name: 'plaque.stl' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/^Ce bon reprend les leçons mot pour mot/),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(
        'Taille 40 × 25 × 5 mm : dans le plateau de 256 × 256 × 256 mm.',
      ),
    ).toBeOnTheScreen()
    for (const title of [
      'Les quatre réglages des leçons',
      'La hauteur de couche',
      'Le rôle de l’adulte',
      'Check-list à suivre avec ton adulte',
      'Si quelque chose ne va pas : on arrête',
      'Par clé USB',
      'Qui a lancé l’impression ?',
    ])
      expect(screen.getByRole('header', { name: title })).toBeOnTheScreen()
    expect(screen.getByText(layerHeight)).toBeOnTheScreen()
    // The USB procedure is numbered, the time and filament read in it.
    expect(screen.getByText(usb)).toBeOnTheScreen()
    expect(screen.getByText('1.')).toBeOnTheScreen()
    // Nothing starts a print: no such button in the app.
    expect(screen.queryByRole('button', { name: /^Lancer/ })).toBeNull()
    await fireEvent.press(
      screen.getByRole('button', { name: 'Retour à la bibliothèque' }),
    )
    expect(
      await screen.findByRole('header', { name: 'Gabarits à régler' }),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'shares the slip as text and prints it on the site',
  async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined })
    slipServer()
    await openSlip()
    await fireEvent.press(await shareButton())
    expect(share).toHaveBeenCalledTimes(1)
    const [content] = share.mock.calls[0]!
    const message = (content as { message: string }).message
    expect((content as { title: string }).title).toBe(
      'Bon d’impression · plaque.stl',
    )
    expect(message).toMatch(/^Bon d’impression · plaque\.stl\n\n/)
    expect(message).toContain(`- ${layerHeight}`)
    expect(message).toContain(`1. ${usb}`)
    expect(message).toContain('Check-list à suivre avec ton adulte')
    // No backtick of the reviewed texts: plain words.
    expect(message).not.toContain('`')
    expect(message).toMatch(
      new RegExp(`Le bon sur le site : ${server}/library/${file.id}/print$`),
    )
    // Printing happens on the site, in the browser.
    const print = screen.getByRole('button', {
      name: 'Imprimer le bon sur le site',
    })
    expect(print.props.accessibilityHint).toBe('Ouvre le navigateur')
    await fireEvent.press(print)
    expect(Linking.openURL).toHaveBeenCalledWith(
      `${server}/library/${file.id}/print`,
    )
    share.mockRejectedValueOnce(new Error('No share target'))
    await fireEvent.press(await shareButton())
    expect(
      await screen.findByText('Le bon n’a pas pu être partagé. Réessaie.'),
    ).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'keeps the slip closed until the lessons are done and their quiz passed',
  async () => {
    const gate = { open: false }
    const lesson = firstLesson!
    const calls = slipServer({
      slip: () =>
        gate.open
          ? { body: passed }
          : apiError('LESSON_REQUIRED', 409, {
              missing: 'rules,start,slicing',
              path: lesson,
            }),
      routes: {
        'GET /paths/my-first-print': { body: learning.course },
        [`GET ${lesson}`]: { body: learning.lesson },
        [`GET ${lesson}/exercise`]: { body: learning.exercise },
        [`GET ${lesson}/bookmark`]: {
          body: { step: null, furthestStep: null },
        },
        [`GET ${lesson}/completion`]: { body: { completedAt: null } },
        [`GET ${lesson}/quiz`]: { body: learning.quiz },
        [`GET ${lesson}/realization`]: { body: { realization: null } },
      },
    })
    await openSlip()
    expect(
      await screen.findByRole('header', { name: 'Apprendre d’abord' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/^Avant le bon d’impression, termine d’abord/),
    ).toBeOnTheScreen()
    // Closed: nothing of the slip, nothing to share, nothing to record.
    expect(screen.queryByText(layerHeight)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Partager le bon' })).toBeNull()
    expect(screen.queryByLabelText('Code parent')).toBeNull()
    // The lesson opens in the app, with its quiz.
    await fireEvent.press(
      screen.getByRole('button', { name: 'Ouvrir la leçon' }),
    )
    expect(await screen.findByText('Première esquisse')).toBeOnTheScreen()
    expect(Linking.openURL).not.toHaveBeenCalled()
    // Done and its quiz passed, the API opens the slip.
    gate.open = true
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }))
    await pullToRefresh()
    expect(await screen.findByText(layerHeight)).toBeOnTheScreen()
    expect(sentTo(calls, 'GET', slipPath).length).toBeGreaterThan(1)
  },
)

it('shows only the refusal of a file that failed a check', async () => {
  slipServer({
    slip: {
      body: {
        artifact: file,
        check: { ok: false, code: 'OUT_OF_BED', size: [300, 20, 5] },
      },
    },
  })
  await openSlip()
  expect(
    await screen.findByText(
      'La pièce mesure 300 × 20 × 5 mm : elle dépasse le plateau. Ce n’est pas ta faute : montre-la à ton adulte.',
    ),
  ).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Partager le bon' })).toBeNull()
  expect(screen.queryByText(layerHeight)).toBeNull()
  expect(
    screen.queryByRole('header', { name: 'Qui a lancé l’impression ?' }),
  ).toBeNull()
})

it('tells a mesh not closed, and a gate whose lesson it does not know', async () => {
  let gate = false
  slipServer({
    slip: () =>
      gate
        ? apiError('LESSON_REQUIRED', 409, { missing: 'rules', path: '/x' })
        : {
            body: {
              artifact: file,
              check: { ok: false, code: 'NOT_MANIFOLD', reason: 'NotManifold' },
            },
          },
  })
  await openSlip()
  expect(
    await screen.findByText(/^Le maillage n’est pas fermé/),
  ).toBeOnTheScreen()
  gate = true
  await pullToRefresh()
  expect(
    await screen.findByRole('header', { name: 'Apprendre d’abord' }),
  ).toBeOnTheScreen()
  // Only a lesson of the slip is linked.
  expect(screen.queryByRole('button', { name: 'Ouvrir la leçon' })).toBeNull()
})

itAcrossScreens(
  'has the adult note the start with its code, kept nowhere',
  async () => {
    const calls = slipServer()
    const queries = jest.spyOn(QueryCache.prototype, 'build')
    const mutations = jest.spyOn(MutationCache.prototype, 'build')
    await openSlip()
    const record = await screen.findByRole('button', {
      name: 'Noter dans le journal',
    })
    expect(record).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Code parent'), parentCode)
    await fireEvent.press(record)
    expect(
      await screen.findByText(
        'Noté dans le journal : Papa a lancé l’impression de « plaque.stl ».',
      ),
    ).toBeOnTheScreen()
    expect(sentTo(calls, 'POST', launchPath).map(({ body }) => body)).toEqual([
      { launched: true, parentCode },
    ])
    expect(screen.getByLabelText('Code parent').props.value).toBe('')
    // The code is no variable of a query nor of a mutation.
    expect(JSON.stringify(queries.mock.calls)).not.toContain(parentCode)
    expect(JSON.stringify(mutations.mock.calls)).not.toContain(parentCode)
  },
)

itAcrossScreens('tells a refused parent code', async () => {
  slipServer({
    routes: {
      [`POST ${launchPath}`]: apiError('PARENT_CODE_INVALID', 403),
    },
  })
  await openSlip()
  await fireEvent.changeText(
    await screen.findByLabelText('Code parent'),
    '11111111',
  )
  await fireEvent.press(
    screen.getByRole('button', { name: 'Noter dans le journal' }),
  )
  expect(await screen.findByRole('alert')).toBeOnTheScreen()
  expect(screen.queryByText(/^Noté dans le journal/)).toBeNull()
})

itAcrossScreens(
  'has an adult tick for one of its children, chosen by name',
  async () => {
    const child = (n: number, displayName: string) => ({
      id: id(n),
      displayName,
      username: displayName.toLowerCase(),
      age: 11,
      autonomyAllowed: true,
      guardians: [{ id: parentProfile.id, displayName: 'Papa' }],
      privileges: [],
      blocks: [],
    })
    const children = [child(80, 'Louve'), child(81, 'Renard')]
    const calls = slipServer({
      me: parentProfile,
      routes: { 'GET /children': { body: children } },
    })
    await openSlip()
    // The adult reads the checklist « with the child ».
    expect(
      await screen.findByRole('header', {
        name: 'Check-list à suivre avec l’enfant',
      }),
    ).toBeOnTheScreen()
    expect(screen.queryByLabelText('Code parent')).toBeNull()
    await fireEvent.press(await screen.findByRole('radio', { name: 'Renard' }))
    const record = screen.getByRole('button', { name: 'Noter dans le journal' })
    expect(record).toBeDisabled()
    await fireEvent.press(
      screen.getByRole('checkbox', {
        name: 'Je suis l’adulte : j’ai lancé l’impression sur l’écran de la machine.',
      }),
    )
    await fireEvent.press(record)
    expect(await screen.findByText(/^Noté dans le journal/)).toBeOnTheScreen()
    expect(sentTo(calls, 'POST', launchPath).map(({ body }) => body)).toEqual([
      { launched: true, childId: id(81) },
    ])
  },
)

it('tells an adult without a child that there is nothing to note', async () => {
  slipServer({ me: parentProfile, routes: { 'GET /children': { body: [] } } })
  await openSlip()
  expect(
    await screen.findByText(
      'Aucun enfant n’est lié à ton compte : rien à noter.',
    ),
  ).toBeOnTheScreen()
  expect(
    screen.getByRole('button', { name: 'Noter dans le journal' }),
  ).toBeDisabled()
})

itAcrossScreens(
  'needs the network: the slip is never kept on the phone',
  async () => {
    const background = appState()
    const network = { online: true }
    slipServer({
      slip: () => {
        if (!network.online) throw new TypeError('Network request failed')
        return { body: passed }
      },
    })
    await openSlip()
    await screen.findByText(layerHeight)
    await background()
    await waitFor(() => expect(cacheText()).toContain('"profile"'))
    expect(cacheText()).not.toContain('print-slip')
    expect(cacheText()).not.toContain('0.20mm Standard')
    network.online = false
    await pullToRefresh()
    // The slip read stays shown, with the notice of the app.
    expect(
      await screen.findByText(/^Pas de réseau : l’atelier est injoignable/),
    ).toBeOnTheScreen()
    expect(screen.getByText(layerHeight)).toBeOnTheScreen()
  },
)

itAcrossScreens(
  'passes the accessibility audit and speaks English',
  async () => {
    slipServer()
    await openSlip()
    await screen.findByText(layerHeight)
    expect(inaccessibleControls().slice(1)).toEqual([])
    await fireEvent.press(screen.getByRole('radio', { name: 'Anglais' }))
    expect(
      await screen.findByRole('header', {
        name: 'The four settings of the lessons',
      }),
    ).toBeOnTheScreen()
    expect(
      screen.getByText(printSlipSheet.settings[1]!.quotes[0]!.en),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('button', { name: 'Share the slip' }),
    ).toBeOnTheScreen()
    expect(
      screen.getByRole('button', { name: 'Print the slip on the site' }),
    ).toBeOnTheScreen()
  },
)
