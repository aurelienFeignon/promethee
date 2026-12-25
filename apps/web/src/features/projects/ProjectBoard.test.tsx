// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import {
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ProjectTask } from '@promethee/api-client'
import { ProjectBoard } from './ProjectBoard'
import {
  parent,
  apiError,
  deferred,
  learner,
  mockApi,
  renderWithProviders,
} from '../../test/render'
import { task, uuid } from '../../test/library-fixtures'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const projectId = uuid(100)
const tasksPath = `/projects/${projectId}/tasks`
const assignees = [
  { id: learner.id, displayName: learner.displayName },
  { id: parent.id, displayName: parent.displayName },
]

function renderBoard() {
  return renderWithProviders(
    <ProjectBoard userId={learner.id} projectId={projectId} />,
  )
}

function card(title: string) {
  return within(screen.getByRole('region', { name: title }))
}

function patches(calls: ReturnType<typeof mockApi>['calls']) {
  return calls.filter(({ method }) => method === 'PATCH')
}

it('announces loading, then sorts tasks into their columns', async () => {
  const reply = deferred<{ body: unknown }>()
  mockApi({ [`GET ${tasksPath}`]: () => reply.promise })
  await renderBoard()

  expect(screen.getByRole('status').textContent).toBe('Chargement des tâches…')
  reply.resolve({
    body: {
      tasks: [
        task(1, { title: 'Dessiner' }),
        task(2, { title: 'Imprimer', status: 'DONE', assigneeId: parent.id }),
      ],
      assignees,
    },
  })

  const todo = within(await screen.findByRole('region', { name: 'À faire' }))
  expect(todo.getByRole('heading', { name: 'Dessiner' })).toBeTruthy()
  expect(
    within(screen.getByRole('region', { name: 'En cours' })).getByText(
      'Aucune tâche.',
    ),
  ).toBeTruthy()
  const done = within(screen.getByRole('region', { name: 'Terminé' }))
  expect(done.getByRole('heading', { name: 'Imprimer' })).toBeTruthy()
  expect(
    card('Imprimer').getByRole('combobox', { name: 'Attribuée à' }),
  ).toHaveProperty('value', parent.id)
  expect(
    card('Dessiner').getByRole('button', { name: 'Enregistrer' }),
  ).toHaveProperty('disabled', true)
})

it('reports a board error and retries', async () => {
  let attempt = 0
  mockApi({
    [`GET ${tasksPath}`]: () =>
      ++attempt === 1
        ? apiError('FORBIDDEN', 403)
        : { body: { tasks: [], assignees } },
  })
  await renderBoard()

  expect(await screen.findByText('Cet accès est refusé.')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'À faire' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(await screen.findAllByText('Aucune tâche.')).toHaveLength(3)
})

it('creates an assigned task, announces it and reloads the board', async () => {
  let created = false
  const reply = deferred<{ status: number; body: unknown }>()
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: created
          ? [task(3, { title: 'Poncer', assigneeId: parent.id })]
          : [],
        assignees,
      },
    }),
    [`POST ${tasksPath}`]: () => reply.promise,
  })
  await renderBoard()
  const title = await screen.findByRole('textbox', { name: /Nom de la tâche/ })
  const addButton = screen.getByRole('button', { name: 'Ajouter la tâche' })

  await userEvent.type(title, '   ')
  expect(addButton).toHaveProperty('disabled', true)
  const form = title.closest('form')!
  fireEvent.submit(form)
  await userEvent.clear(title)
  await userEvent.type(title, 'Poncer')
  await userEvent.selectOptions(
    within(form).getByRole('combobox', { name: 'Attribuée à' }),
    parent.id,
  )
  await userEvent.click(addButton)

  expect(
    await screen.findByRole('button', { name: 'Ajout en cours…' }),
  ).toHaveProperty('disabled', true)
  expect(title).toHaveProperty('disabled', true)
  fireEvent.submit(form)
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1)
  expect(api.calls.find(({ method }) => method === 'POST')?.body).toEqual({
    title: 'Poncer',
    assigneeId: parent.id,
  })
  created = true
  reply.resolve({ status: 201, body: task(3, { title: 'Poncer' }) })

  expect((await screen.findByRole('status')).textContent).toBe(
    'Tâche enregistrée.',
  )
  expect(await screen.findByRole('heading', { name: 'Poncer' })).toBeTruthy()
  expect(title).toHaveProperty('value', '')
  expect(
    within(form).getByRole('combobox', { name: 'Attribuée à' }),
  ).toHaveProperty('value', '')
  expect(api.calls.filter(({ method }) => method === 'GET')).toHaveLength(2)
})

it('sends an unassigned task and retries after a creation error', async () => {
  let attempt = 0
  const api = mockApi({
    [`GET ${tasksPath}`]: { body: { tasks: [], assignees } },
    [`POST ${tasksPath}`]: () =>
      ++attempt === 1
        ? apiError('INVALID_REQUEST', 400)
        : { status: 201, body: task(4) },
  })
  await renderBoard()
  const title = await screen.findByRole('textbox', { name: /Nom de la tâche/ })
  await userEvent.type(title, 'Mesurer{Enter}')

  expect(await screen.findByText('La demande est invalide.')).toBeTruthy()
  expect(title).toHaveProperty('value', 'Mesurer')
  // Retrying needs a title again once the field was emptied.
  await userEvent.clear(title)
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
  expect(api.calls.filter(({ method }) => method === 'POST')).toHaveLength(1)
  await userEvent.type(title, 'Mesurer')
  await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))

  expect(await screen.findByRole('status')).toBeTruthy()
  const posts = api.calls.filter(({ method }) => method === 'POST')
  expect(posts.map(({ body }) => body)).toEqual([
    { title: 'Mesurer', assigneeId: null },
    { title: 'Mesurer', assigneeId: null },
  ])
})

it('moves a task, focuses the board heading and announces the change', async () => {
  let moved = false
  const reply = deferred<{ body: unknown }>()
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(5, {
            title: 'Assembler',
            status: moved ? 'IN_PROGRESS' : 'TODO',
            version: moved ? 3 : 2,
          }),
        ],
        assignees,
      },
    }),
    [`PATCH ${tasksPath}/${uuid(5)}`]: () => reply.promise,
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Assembler' })
  const save = card('Assembler').getByRole('button', { name: 'Enregistrer' })

  const status = card('Assembler').getByRole('combobox', { name: 'Statut' })
  await userEvent.selectOptions(status, 'IN_PROGRESS')
  expect(save).toHaveProperty('disabled', false)
  await userEvent.selectOptions(status, 'TODO')
  expect(save).toHaveProperty('disabled', true)
  await userEvent.selectOptions(status, 'IN_PROGRESS')
  await userEvent.click(save)

  expect(
    await card('Assembler').findByRole('button', { name: 'Enregistrement…' }),
  ).toHaveProperty('disabled', true)
  expect(status).toHaveProperty('disabled', true)
  fireEvent.submit(status.closest('form')!)
  expect(patches(api.calls)).toHaveLength(1)
  expect(patches(api.calls)[0].body).toEqual({
    status: 'IN_PROGRESS',
    assigneeId: null,
    version: 2,
  })
  moved = true
  reply.resolve({ body: task(5, { status: 'IN_PROGRESS', version: 3 }) })

  expect((await screen.findByRole('status')).textContent).toBe(
    'Tâche enregistrée.',
  )
  await waitFor(() =>
    expect(
      within(screen.getByRole('region', { name: 'En cours' })).queryByRole(
        'heading',
        { name: 'Assembler' },
      ),
    ).toBeTruthy(),
  )
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Tâches' }),
  )
})

it('reassigns a task without moving the focus', async () => {
  const current: ProjectTask = task(6, {
    title: 'Peindre',
    assigneeId: learner.id,
  })
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({ body: { tasks: [current], assignees } }),
    [`PATCH ${tasksPath}/${uuid(6)}`]: ({ body }) => {
      Object.assign(current, body, { version: 2 })
      return { body: current }
    },
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Peindre' })

  const assignee = card('Peindre').getByRole('combobox', {
    name: 'Attribuée à',
  })
  await userEvent.selectOptions(assignee, '')
  await userEvent.click(
    card('Peindre').getByRole('button', { name: 'Enregistrer' }),
  )

  expect(await screen.findByRole('status')).toBeTruthy()
  expect(patches(api.calls)[0].body).toEqual({
    status: 'TODO',
    assigneeId: null,
    version: 1,
  })
  expect(document.activeElement).not.toBe(
    screen.getByRole('heading', { name: 'Tâches' }),
  )
  await waitFor(() =>
    expect(
      card('Peindre').getByRole('button', { name: 'Enregistrer' }),
    ).toHaveProperty('disabled', true),
  )
  expect(assignee).toHaveProperty('value', '')
})

it('warns about a conflicting edit and reloads the latest task', async () => {
  let version = 1
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(7, {
            title: 'Coller',
            assigneeId: version === 1 ? null : parent.id,
            version,
          }),
        ],
        assignees,
      },
    }),
    [`PATCH ${tasksPath}/${uuid(7)}`]: () => {
      // Someone else took the task meanwhile.
      version = 4
      return apiError('CONFLICT', 409)
    },
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Coller' })

  await userEvent.selectOptions(
    card('Coller').getByRole('combobox', { name: 'Attribuée à' }),
    learner.id,
  )
  await userEvent.click(
    card('Coller').getByRole('button', { name: 'Enregistrer' }),
  )

  expect(
    await card('Coller').findByText(
      'Cette tâche a changé. Vérifie son état avant de réessayer.',
    ),
  ).toBeTruthy()
  await waitFor(() =>
    expect(
      card('Coller').getByRole('combobox', { name: 'Attribuée à' }),
    ).toHaveProperty('value', parent.id),
  )
  expect(
    card('Coller').getByRole('button', { name: 'Enregistrer' }),
  ).toHaveProperty('disabled', true)
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
  expect(screen.queryByRole('status')).toBeNull()
  expect(api.calls.filter(({ method }) => method === 'GET')).toHaveLength(2)
})

it('keeps the conflict warning when the other edit moved the task', async () => {
  let version = 1
  const conflictText =
    'Cette tâche a changé. Vérifie son état avant de réessayer.'
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(9, {
            title: 'Poncer',
            status: version === 1 ? 'TODO' : 'IN_PROGRESS',
            version,
          }),
        ],
        assignees,
      },
    }),
    [`PATCH ${tasksPath}/${uuid(9)}`]: ({ body }) => {
      if (version === 1) {
        // Someone else started the task meanwhile.
        version = 2
        return apiError('CONFLICT', 409)
      }
      return { body: task(9, { ...(body as object), version: 3 }) }
    },
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Poncer' })

  await userEvent.selectOptions(
    card('Poncer').getByRole('combobox', { name: 'Attribuée à' }),
    learner.id,
  )
  await userEvent.click(
    card('Poncer').getByRole('button', { name: 'Enregistrer' }),
  )

  const doing = within(screen.getByRole('region', { name: 'En cours' }))
  await doing.findByRole('heading', { name: 'Poncer' })
  expect(card('Poncer').getByText(conflictText)).toBeTruthy()
  expect(document.activeElement).toBe(
    screen.getByRole('heading', { name: 'Tâches' }),
  )

  // Saving again against the latest version clears the warning.
  await userEvent.selectOptions(
    card('Poncer').getByRole('combobox', { name: 'Attribuée à' }),
    learner.id,
  )
  await userEvent.click(
    card('Poncer').getByRole('button', { name: 'Enregistrer' }),
  )
  expect((await screen.findByRole('status')).textContent).toBe(
    'Tâche enregistrée.',
  )
  expect(screen.queryByText(conflictText)).toBeNull()
  expect(patches(api.calls).map(({ body }) => body)).toEqual([
    { status: 'TODO', assigneeId: learner.id, version: 1 },
    { status: 'IN_PROGRESS', assigneeId: learner.id, version: 2 },
  ])
})

it('keeps the draft after a server error and retries the same update', async () => {
  let attempt = 0
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(8, {
            title: 'Vernir',
            status: attempt > 1 ? 'DONE' : 'TODO',
            version: attempt > 1 ? 2 : 1,
          }),
        ],
        assignees,
      },
    }),
    [`PATCH ${tasksPath}/${uuid(8)}`]: () =>
      ++attempt === 1
        ? apiError('DATABASE_UNAVAILABLE', 503)
        : { body: task(8, { status: 'DONE', version: 2 }) },
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Vernir' })
  await userEvent.selectOptions(
    card('Vernir').getByRole('combobox', { name: 'Statut' }),
    'DONE',
  )
  await userEvent.click(
    card('Vernir').getByRole('button', { name: 'Enregistrer' }),
  )

  expect(await screen.findByText('La base est indisponible.')).toBeTruthy()
  expect(
    card('Vernir').getByRole('combobox', { name: 'Statut' }),
  ).toHaveProperty('value', 'DONE')
  await userEvent.click(
    card('Vernir').getByRole('button', { name: 'Réessayer' }),
  )

  expect((await screen.findByRole('status')).textContent).toBe(
    'Tâche enregistrée.',
  )
  expect(patches(api.calls).map(({ body }) => body)).toEqual([
    { status: 'DONE', assigneeId: null, version: 1 },
    { status: 'DONE', assigneeId: null, version: 1 },
  ])
  expect(screen.queryByText('La base est indisponible.')).toBeNull()
})

it('keeps the draft and warns when another account changes the task', async () => {
  let version = 1
  const staleText =
    'Cette tâche vient d’être modifiée par un autre compte. Vérifie son état avant d’enregistrer.'
  const api = mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(11, {
            title: 'Visser',
            assigneeId: version === 1 ? null : parent.id,
            version,
          }),
        ],
        assignees,
      },
    }),
    [`PATCH ${tasksPath}/${uuid(11)}`]: () => apiError('CONFLICT', 409),
  })
  const { client } = await renderBoard()
  await screen.findByRole('heading', { name: 'Visser' })
  const assignee = () =>
    card('Visser').getByRole('combobox', { name: 'Attribuée à' })
  await userEvent.selectOptions(assignee(), learner.id)

  // A realtime notice reloads the board after another account's edit.
  version = 2
  await client.invalidateQueries()

  expect(await card('Visser').findByText(staleText)).toBeTruthy()
  expect(assignee()).toHaveProperty('value', learner.id)
  await userEvent.click(
    card('Visser').getByRole('button', { name: 'Enregistrer' }),
  )
  expect(patches(api.calls)[0]?.body).toMatchObject({ version: 1 })
  expect(
    await card('Visser').findByText(
      'Cette tâche a changé. Vérifie son état avant de réessayer.',
    ),
  ).toBeTruthy()
  expect(card('Visser').queryByText(staleText)).toBeNull()
})

it('shows no stale notice without a draft', async () => {
  let version = 1
  mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: { tasks: [task(12, { title: 'Peindre', version })], assignees },
    }),
  })
  const { client } = await renderBoard()
  await screen.findByRole('heading', { name: 'Peindre' })

  version = 2
  await client.invalidateQueries()

  expect(screen.queryByRole('alert')).toBeNull()
  expect(
    screen.queryByText(/vient d’être modifiée par un autre compte/),
  ).toBeNull()
})

it('keeps the draft and the notice when another account moves the task', async () => {
  let version = 1
  mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: [
          task(13, {
            title: 'Câbler',
            status: version === 1 ? 'TODO' : 'IN_PROGRESS',
            version,
          }),
        ],
        assignees,
      },
    }),
  })
  const { client } = await renderBoard()
  await screen.findByRole('heading', { name: 'Câbler' })
  await userEvent.selectOptions(
    card('Câbler').getByRole('combobox', { name: 'Attribuée à' }),
    learner.id,
  )

  version = 2
  await client.invalidateQueries()

  const doing = within(screen.getByRole('region', { name: 'En cours' }))
  await doing.findByRole('heading', { name: 'Câbler' })
  expect(
    card('Câbler').getByText(
      'Cette tâche vient d’être modifiée par un autre compte. Vérifie son état avant d’enregistrer.',
    ),
  ).toBeTruthy()
  expect(
    card('Câbler').getByRole('combobox', { name: 'Attribuée à' }),
  ).toHaveProperty('value', learner.id)
})

it('drops the draft of a task that left the board', async () => {
  let listed = true
  mockApi({
    [`GET ${tasksPath}`]: () => ({
      body: {
        tasks: listed ? [task(14, { title: 'Percer' })] : [],
        assignees,
      },
    }),
  })
  const { client } = await renderBoard()
  await screen.findByRole('heading', { name: 'Percer' })
  await userEvent.selectOptions(
    card('Percer').getByRole('combobox', { name: 'Attribuée à' }),
    learner.id,
  )

  listed = false
  await client.invalidateQueries()
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: 'Percer' })).toBeNull(),
  )
  listed = true
  await client.invalidateQueries()

  await screen.findByRole('heading', { name: 'Percer' })
  expect(
    card('Percer').getByRole('combobox', { name: 'Attribuée à' }),
  ).toHaveProperty('value', '')
  expect(
    card('Percer').getByRole('button', { name: 'Enregistrer' }),
  ).toHaveProperty('disabled', true)
})

it('keeps a saved card busy until the board shows the new version', async () => {
  const staleText =
    'Cette tâche vient d’être modifiée par un autre compte. Vérifie son état avant d’enregistrer.'
  const refreshed = deferred<{ body: unknown }>()
  let loads = 0
  mockApi({
    [`GET ${tasksPath}`]: () =>
      ++loads === 1
        ? { body: { tasks: [task(11, { title: 'Scier' })], assignees } }
        : refreshed.promise,
    [`PATCH ${tasksPath}/${uuid(11)}`]: () => ({
      body: task(11, { title: 'Scier', status: 'DONE', version: 2 }),
    }),
  })
  await renderBoard()
  await screen.findByRole('heading', { name: 'Scier' })

  await userEvent.selectOptions(
    card('Scier').getByRole('combobox', { name: 'Statut' }),
    'DONE',
  )
  await userEvent.click(
    card('Scier').getByRole('button', { name: 'Enregistrer' }),
  )

  // The saved version is newer than the board until the refresh lands: this
  // is the caller's own change, not someone else's.
  expect(
    await card('Scier').findByRole('button', { name: 'Enregistrement…' }),
  ).toHaveProperty('disabled', true)
  expect(
    card('Scier').getByRole('combobox', { name: 'Statut' }),
  ).toHaveProperty('disabled', true)
  expect(screen.queryByText(staleText)).toBeNull()

  refreshed.resolve({
    body: {
      tasks: [task(11, { title: 'Scier', status: 'DONE', version: 2 })],
      assignees,
    },
  })
  const done = within(screen.getByRole('region', { name: 'Terminé' }))
  await done.findByRole('heading', { name: 'Scier' })
  await waitFor(() =>
    expect(
      card('Scier').getByRole('button', { name: 'Enregistrer' }),
    ).toHaveProperty('disabled', true),
  )
  expect(
    card('Scier').getByRole('combobox', { name: 'Statut' }),
  ).toHaveProperty('disabled', false)
  expect(screen.queryByText(staleText)).toBeNull()
})
