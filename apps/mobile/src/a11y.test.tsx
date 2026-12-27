import { fireEvent, render, screen } from '@testing-library/react-native'
import { App } from './App'
import { inaccessibleControls } from './test/a11y'
import {
  accountReads,
  info,
  learning,
  mockApi,
  homeReads,
  parentProfile,
  resume,
  lessonPath,
  secureStore,
  server,
  storeSession,
} from './test/api'
import { item, line, workshopServer } from './test/workshop'

beforeEach(() => {
  secureStore.clear()
  storeSession()
})

const day = '2026-12-20T10:00:00.000Z'
const screws = item(2, { name: 'Vis M3', quantity: 40, lowStockThreshold: 10 })
const evidence = {
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
  title: 'Première esquisse',
  locale: 'fr',
}

/** Every read of the screens walked below, from one workshop. */
function everyRead() {
  workshopServer([screws], [line(3, screws, 12)], {
    ...accountReads,
    'GET /paths': { body: learning.catalog },
    'GET /paths/freecad': { body: learning.course },
    'GET /me/progress': { body: learning.progress },
    'GET /me/resume': {
      body: {
        resume: {
          course: { slug: 'freecad', title: 'FreeCAD', locale: 'fr' },
          module: { slug: 'discovery', title: 'Découverte', locale: 'fr' },
          lesson: { ...learning.lesson, stepCount: 3 },
          step: 2,
        },
      },
    },
    'GET /me/rewards': {
      body: {
        lessons: 1,
        points: 10,
        badges: [{ id: 'first-lesson', current: 1, goal: 1, earnedAt: day }],
      },
    },
    'GET /me/skills': {
      body: [
        {
          skill: 'freecad-first-sketch',
          level: 'GUIDED_PRACTICE',
          badge: 'first-sketch',
          earnedAt: day,
          exercisePassedAt: day,
          exerciseAvailable: true,
          reviewedAt: null,
          masteredAt: null,
          evidence,
        },
      ],
    },
    'GET /me/learning-history': {
      body: {
        entries: [{ ...evidence, completedAt: day, realization: null }],
        hasMore: false,
      },
    },
    [`GET ${lessonPath}`]: { body: learning.lesson },
    [`GET ${lessonPath}/bookmark`]: { body: { step: 2, furthestStep: 2 } },
    [`GET ${lessonPath}/completion`]: { body: { completedAt: null } },
    [`GET ${lessonPath}/exercise`]: { body: learning.exercise },
    [`GET ${lessonPath}/quiz`]: { body: learning.quiz },
    [`GET ${lessonPath}/realization`]: { body: { realization: null } },
    'GET /artifacts': { body: learning.artifacts },
  })
}

const press = async (role: 'button' | 'tab', name: string) =>
  fireEvent.press(await screen.findByRole(role, { name }))

/** Waits for an element of the screen, a header by default, then audits. */
async function audit(
  name: string | RegExp,
  role: 'header' | 'button' | 'link' = 'header',
) {
  expect(await screen.findByRole(role, { name })).toBeOnTheScreen()
  return inaccessibleControls()
}

it('names, gives a role and a 48 dp target to every control of each screen', async () => {
  everyRead()
  await render(<App server={server} retry={false} />)
  const home = () => press('button', 'Accueil')
  const report: Record<string, [number, ...string[]]> = {}

  report.home = await audit('Reprendre mon apprentissage')
  await press('button', 'Explorer les parcours')
  report.catalog = await audit('FreeCAD')
  await press('button', 'Voir le parcours · FreeCAD')
  report.course = await audit('Découverte')
  await home()
  await press('button', 'Reprendre la leçon')
  // Once the quiz is read, which comes after the lesson.
  report.lesson = await audit('Vérifier mes réponses', 'button')
  await home()
  await press('button', 'Projets')
  report.projects = await audit('Construire notre robot')
  await press('button', 'Voir le projet · Construire notre robot')
  report.project = await audit('Matériel')
  await press('button', 'Retour')
  await press('button', 'Inventaire de l’atelier')
  report.inventory = await audit('Vis M3')
  await press('button', 'Voir l’article · Vis M3')
  report.item = await audit('Ajuster le stock de Vis M3', 'button')
  await home()
  await press('button', 'Progrès')
  report.skills = await audit('Mes badges et mes points')
  await press('tab', 'Historique')
  report.history = await audit(/^Première esquisse, /, 'link')
  await home()
  await press('button', 'Bibliothèque')
  report.library = await audit('Déposer un fichier STL')
  await home()
  await press('button', 'Mon compte')
  report.account = await audit(/^Ce que voient tes parents/, 'link')

  // Each screen has controls, all of them accessible.
  for (const [name, [pressables, ...problems]] of Object.entries(report)) {
    expect([name, problems]).toEqual([name, []])
    expect(pressables).toBeGreaterThan(3)
  }
}, 60_000)

it('keeps the family screens of a parent accessible', async () => {
  const child = {
    id: parentProfile.id.replace(/2$/, '3'),
    displayName: 'Louve',
    username: 'louve',
    age: 11,
    autonomyAllowed: true,
    guardians: [{ id: parentProfile.id, displayName: 'Papa' }],
    privileges: [],
    blocks: [{ code: 'projects.read', by: 'Papa', mine: true }],
  }
  mockApi({
    'GET /info': info,
    'GET /me': { body: parentProfile },
    ...homeReads,
    ...accountReads,
    'GET /me/resume': resume,
    'GET /children': { body: [child] },
    [`GET /children/${child.id}/journal`]: {
      body: { entries: [], hasMore: false },
    },
    [`GET /children/${child.id}/devices`]: { body: [] },
    'GET /accounts/pending': {
      body: [
        {
          id: child.id,
          displayName: 'Maman',
          email: 'maman@example.com',
          createdAt: day,
        },
      ],
    },
  })
  await render(<App server={server} retry={false} />)
  const report: Record<string, [number, ...string[]]> = {}
  await press('button', 'Mon compte')
  report.account = await audit('Appareils connectés')
  await fireEvent.press(
    await screen.findByRole('link', { name: /^Famille et droits/ }),
  )
  report.family = await audit('Louve')
  await press('button', 'Retour')
  await fireEvent.press(
    await screen.findByRole('link', { name: /^Comptes à valider/ }),
  )
  report.approvals = await audit('Valider le compte de Maman', 'button')
  for (const [name, [pressables, ...problems]] of Object.entries(report)) {
    expect([name, problems]).toEqual([name, []])
    expect(pressables).toBeGreaterThan(3)
  }
}, 60_000)
