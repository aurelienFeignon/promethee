import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { cubeStl } from '../../apps/api/src/test/stl'
import { callApi, signIn } from './helpers'

/**
 * The learner journey of the foundation, one scenario per test. Each one
 * signs in on its own page, and the learners whose progress matters have
 * an account of their own (`start-api.mjs`): `tester` keeps an empty
 * progress, `sketcher` plays the first lesson, `rereader` reviews it once
 * completed, `progresser` reads its progress, `apprentice` is reviewed by
 * its `mentor`, `crafter` files its parts.
 */
const firstSketch = '/paths/freecad/modules/discovery/lessons/first-sketch'

const account = (page: Page) =>
  page.getByRole('button', { name: /^(Mon compte|My account)$/ }).click()
const closeAccount = (page: Page) =>
  page.getByRole('button', { name: /^(Fermer|Close)$/ }).click()
const signOut = async (page: Page) => {
  await account(page)
  await page.getByRole('button', { name: 'Se déconnecter' }).click()
}
/** Fills the sign-in form already on the page. */
const fillSignIn = async (page: Page, login: string, password: string) => {
  await page.getByLabel('E-mail ou identifiant').fill(login)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}
/**
 * Completes the first lesson through the API, its exercise passed or not,
 * for the account signed in on `page`: the state a learner reaches at the
 * end of the player.
 */
const completeFirstSketch = async (
  page: Page,
  { exercise }: { exercise: boolean },
) => {
  if (exercise)
    expect(
      await callApi(page, 'post', `${firstSketch}/exercise`, {
        selected: 'b',
      }),
    ).toMatchObject({ correct: true })
  await callApi(page, 'post', `${firstSketch}/completion`)
}
const workshopLink = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Navigation de l’atelier' })
    .getByRole('link', { name, exact: true })
// Each label of the bottom bar stays on one line and inside its tab.
const expectBottomBar = async (page: Page, labels: string[]) => {
  const bar = page.getByRole('navigation', {
    name: /^(Navigation de l’atelier|Workshop navigation)$/,
  })
  await expect(bar.getByRole('link')).toHaveText(labels)
  expect(
    await bar.getByRole('link').evaluateAll((links) =>
      links.map((link) => {
        const range = document.createRange()
        range.selectNodeContents(link.lastChild!)
        const lines = new Set(
          Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
        ).size
        return {
          lines,
          fits: link.scrollWidth <= link.clientWidth,
          tall: link.getBoundingClientRect().height >= 48,
        }
      }),
    ),
  ).toEqual(labels.map(() => ({ lines: 1, fits: true, tall: true })))
}

test('signs in on the real API and keeps a profile photo', async ({
  page,
  request,
}) => {
  const ready = await request.get('/health/ready')
  expect(await ready.json()).toEqual({ status: 'ready' })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'Connexion à l’atelier' }),
  ).toBeVisible()
  await expect(page.getByText('État de l’API')).toHaveCount(0)
  await fillSignIn(page, 'tester', 'test-only-password')
  await expect(page.getByText('Bonjour Test Learner !')).toBeVisible()
  await expect(page.getByText('Connecté à Prométhée · API v1')).toBeVisible()
  await expect(page.getByText(/Rien à reprendre pour l’instant/)).toBeVisible()
  await expect(page.locator('html')).toHaveClass(/dark/)

  await expect(
    page.getByRole('complementary').getByRole('navigation'),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Bonjour Test Learner !' }),
  ).toBeInViewport()
  await expect(
    page.getByRole('heading', { name: 'Conception 3D — FreeCAD' }),
  ).toBeVisible()
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 24
    canvas.height = 16
    const context = canvas.getContext('2d')!
    context.fillStyle = 'purple'
    context.fillRect(0, 0, 24, 16)
    return canvas.toDataURL('image/png').split(',')[1]!
  })
  await account(page)
  await expect(
    page.getByRole('button', { name: 'Ajouter une photo de profil' }),
  ).toBeEnabled()
  await page.locator('input[type=file]').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByText('Photo de profil enregistrée.')).toBeVisible()
  await closeAccount(page)
  const avatar = page.getByRole('button', { name: 'Mon compte' }).locator('img')
  await expect(avatar).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await page.reload()
  await expect(avatar).toHaveAttribute('src', /^data:image\/jpeg;base64,/)
  await account(page)
  await page.getByRole('button', { name: 'Retirer la photo' }).click()
  await expect(page.getByText('Photo de profil retirée.')).toBeVisible()
  await closeAccount(page)
  await expect(avatar).toHaveCount(0)
})

test('keeps the local preferences and recovers from a network error', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await signIn(page, 'tester', 'test-only-password')
  const apiResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/info') &&
      response.request().headers()['accept-language'] === 'en',
  )
  await account(page)
  await page.getByLabel('Langue').selectOption('en')
  await closeAccount(page)
  expect((await apiResponse).headers()['content-language']).toBe('en')
  await expect(page.getByText('Connected to Prométhée · API v1')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

  await account(page)
  await page.getByLabel('Theme').selectOption('light')
  await expect(page.locator('html')).toHaveClass(/light/)
  await page.reload()
  await account(page)
  await expect(page.getByLabel('Language')).toHaveValue('en')
  await expect(page.getByLabel('Theme')).toHaveValue('light')
  await expect(page.locator('html')).toHaveClass(/light/)
  await page.getByLabel('Theme').selectOption('dark')
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByLabel('Theme').selectOption('system')
  await closeAccount(page)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveClass(/light/)

  await page.route('**/api/v1/info', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('alert')).toHaveText('Could not reach the API.')
  await page.unroute('**/api/v1/info')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByText('Connected to Prométhée · API v1')).toBeVisible()
})

test('browses the paths by age, then reads a lesson on a small screen', async ({
  page,
}) => {
  await signIn(page, 'tester', 'test-only-password')
  await account(page)
  await page.getByLabel('Langue').selectOption('en')
  await closeAccount(page)
  await page.getByRole('link', { name: 'Paths', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: '3D Design — FreeCAD' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: '3D Printing — OrcaSlicer' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Electronics — Fundamentals' }),
  ).toBeVisible()
  const printingCard = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: '3D Printing — OrcaSlicer' }),
  })
  // The seeded learner is 10: only the courses open to that age are marked.
  await expect(printingCard.getByText('Ages 10 and up')).toBeVisible()
  await expect(printingCard.getByText('Suited to your age')).toBeVisible()
  const electronicsCard = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Electronics — Fundamentals' }),
  })
  await expect(electronicsCard.getByText('Ages 11 and up')).toBeVisible()
  await expect(electronicsCard.getByText('Suited to your age')).toHaveCount(0)
  await printingCard.getByRole('link', { name: 'View learning path' }).click()
  await page
    .getByRole('link', { name: /Read your first OrcaSlicer preview/ })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Read your first OrcaSlicer preview' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Download the STL plate' }),
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Workshop navigation' })
    .getByRole('link', { name: 'Paths', exact: true })
    .click()
  const freecadCard = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: '3D Design — FreeCAD' }) })
  await freecadCard.getByRole('link', { name: 'View learning path' }).click()
  await expect(
    page.getByRole('heading', { name: 'Discover the Sketcher workbench' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'From sketch to part' }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Give a sketch volume/ }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Final project · A two-hole plate' }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: /Validate and deliver the files/ })
    .click()
  await expect(page.getByText(/36 mm centre spacing/)).toBeVisible()
  await page.goBack()
  await page.getByRole('link', { name: /Create your first sketch/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Create your first sketch' }),
  ).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Lesson steps' }).getByRole('listitem'),
  ).toHaveCount(4)
  await expect(
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .getByRole('link', { name: '3D Design — FreeCAD' }),
  ).toHaveAttribute('href', '/paths/freecad')
  await expect(page.getByText('Lesson 1 of 2', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  const workshopNavigation = page.getByRole('navigation', {
    name: 'Workshop navigation',
  })
  await expect(page.getByRole('complementary')).toHaveCount(0)
  await expect(workshopNavigation).toBeVisible()
  await expect(workshopNavigation).toHaveCSS('position', 'fixed')
  // On a phone the header keeps the flame, not a cut-off brand name.
  const brandName = page
    .getByRole('banner')
    .getByText('Prométhée', { exact: true })
  await expect(brandName).toHaveCSS('position', 'absolute')
  await expect(brandName).toHaveCSS('width', '1px')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expect(
    page.getByRole('heading', { name: 'Dimensioned sketch' }),
  ).toBeVisible()
  await expect(
    workshopNavigation.getByRole('link', { name: 'Home', exact: true }),
  ).toHaveCSS('color', 'rgb(224, 192, 177)')
  await expectBottomBar(page, [
    'Home',
    'Paths',
    'Projects',
    'Library',
    'Progress',
  ])
  await account(page)
  await page.getByLabel('Language').selectOption('fr')
  await closeAccount(page)
  await expectBottomBar(page, [
    'Accueil',
    'Parcours',
    'Projets',
    'Bibliothèque',
    'Progrès',
  ])
  await expect(
    page.getByRole('heading', { name: 'Créer sa première esquisse' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Dessiner le rectangle' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Première fois dans FreeCAD ?' }),
  ).toBeVisible()
  await expect(page.getByText(/raccourci L/)).toBeVisible()
  await page.getByText('Je suis bloqué dans FreeCAD', { exact: true }).click()
  await expect(page.getByText(/La commande de cote est grisée/)).toBeVisible()
  expect(
    await page.locator('body').evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390)
})

test('bookmarks a step, then plays the lesson to its end with the keyboard', async ({
  page,
}) => {
  // Near half the default limit on a loaded machine (16-19 s seen).
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, 'sketcher', 'sketcher-test-password')
  await page.goto(firstSketch)
  await expect(
    page.getByRole('heading', { name: 'Créer sa première esquisse' }),
  ).toBeVisible()
  await page.getByLabel('Étape', { exact: true }).selectOption('2')
  await page.getByRole('button', { name: 'Enregistrer le repère' }).click()
  await expect(
    page.getByRole('link', { name: 'Reprendre à l’étape 2' }),
  ).toBeVisible()
  // The dashboard card resumes the bookmarked step in the player.
  await workshopLink(page, 'Accueil').click()
  const resumeCard = page.getByRole('region', {
    name: 'Reprendre mon apprentissage',
  })
  await expect(
    resumeCard.getByRole('heading', { name: 'Créer sa première esquisse' }),
  ).toBeVisible()
  await expect(
    resumeCard.getByRole('progressbar', { name: 'Étape 2 sur 4' }),
  ).toBeVisible()
  await resumeCard.getByRole('link', { name: 'Reprendre la leçon' }).click()
  await expect(page).toHaveURL(/\/first-sketch\/play$/)
  await expect(
    page.getByRole('heading', { level: 2, name: 'Dessiner le rectangle' }),
  ).toBeFocused()
  await page.goto(firstSketch)
  const lessonSteps = page.getByRole('region', { name: 'Étapes de la leçon' })
  await expect(lessonSteps.getByText('Repère 2 / 4')).toBeVisible()
  await expect(
    page.locator('#lesson-step-2').getByText('Ton repère'),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Reprendre à l’étape 2' }).click()
  await expect(page).toHaveURL(/#lesson-step-2$/)
  // Step-by-step player, resumed at the bookmark and driven by the keyboard.
  await page
    .getByRole('link', { name: 'Continuer la leçon · étape 2 sur 4' })
    .click()
  await expect(page).toHaveURL(/\/first-sketch\/play$/)
  const stepHeading = (name: string) =>
    page.getByRole('heading', { level: 2, name })
  await expect(stepHeading('Dessiner le rectangle')).toBeFocused()
  await expect(
    page.getByRole('progressbar', { name: 'Étape 2 sur 4' }),
  ).toHaveAttribute('aria-valuenow', '50')
  // The bottom bar leaves its place to the player actions.
  await expect(
    page.getByRole('navigation', { name: 'Navigation de l’atelier' }),
  ).toHaveCount(0)
  const continueWithKeyboard = async () => {
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Continuer' })).toBeFocused()
    await page.keyboard.press('Enter')
  }
  await continueWithKeyboard()
  await expect(stepHeading('Donner les dimensions')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Schéma coté' })).toBeVisible()
  await continueWithKeyboard()
  await expect(stepHeading('Vérifier et enregistrer')).toBeFocused()
  expect(
    await page.locator('body').evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390)
  await continueWithKeyboard()
  await expect(stepHeading('À toi de jouer !')).toBeFocused()
  await page.getByRole('radio', { name: /longueur verticale de 40 mm/ }).check()
  await page.getByRole('button', { name: 'Vérifier ma réponse' }).click()
  await expect(page.getByRole('status')).toContainText('Pas tout à fait')
  await expect(page.getByRole('button', { name: 'Réessayer' })).toBeFocused()
  await page.keyboard.press('Enter')
  await page
    .getByRole('radio', { name: /longueur horizontale de 40 mm/ })
    .check()
  await page.getByRole('button', { name: 'Vérifier ma réponse' }).click()
  await expect(page.getByRole('status')).toContainText('Bonne réponse')
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(stepHeading('Étincelle allumée !')).toBeFocused()
  await page
    .getByRole('button', { name: 'Marquer la leçon comme terminée' })
    .click()
  await expect(page.getByText('Leçon terminée', { exact: true })).toBeVisible()
  await expect(
    page.getByText('Nouveau badge obtenu — Premier pas'),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: 'Continuer vers la leçon suivante' }),
  ).toHaveAttribute(
    'href',
    '/paths/freecad/modules/discovery/lessons/check-constraints',
  )
  await page.getByRole('link', { name: 'Voir la leçon complète' }).click()
  await expect(lessonSteps.getByText('4 / 4 faites')).toBeVisible()
  await expect(lessonSteps.getByText('Étape faite')).toHaveCount(4)
  await expect(lessonSteps.getByText('Repère 4 / 4')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Bonne réponse', { exact: true })).toBeVisible()
  await expect(page.getByText('Leçon terminée', { exact: true })).toBeVisible()
  await expect(lessonSteps.getByText('4 / 4 faites')).toBeVisible()
})

test('reviews a completed lesson from its first step, then resumes the review', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, 'rereader', 'rereader-test-password')
  await completeFirstSketch(page, { exercise: true })
  await page.goto(firstSketch)
  const stepHeading = (name: string) =>
    page.getByRole('heading', { level: 2, name })
  // A completed lesson is reviewed from its first step.
  await page.getByRole('link', { name: 'Revoir la leçon' }).click()
  await expect(stepHeading('Choisir le plan')).toBeFocused()
  await expect(
    page.getByRole('progressbar', { name: 'Étape 1 sur 4' }),
  ).toBeVisible()
  const reviewSaved = page.waitForResponse(
    (response) =>
      response.url().endsWith('/first-sketch/bookmark') &&
      response.request().method() === 'POST' &&
      (response.request().postDataJSON() as { step: number }).step === 2,
  )
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(stepHeading('Dessiner le rectangle')).toBeFocused()
  // Reloading during the review resumes at the step reached.
  await reviewSaved
  await page.reload()
  await expect(stepHeading('Dessiner le rectangle')).toBeFocused()
  await page.getByRole('link', { name: 'Voir la leçon complète' }).click()
  await expect(page.getByText('Leçon terminée', { exact: true })).toBeVisible()
  // A review left midway is resumed, or started over.
  await expect(
    page.getByRole('link', { name: 'Revoir depuis le début' }),
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'Continuer la leçon · étape 2 sur 4' })
    .click()
  await expect(stepHeading('Dessiner le rectangle')).toBeFocused()
  await page.getByRole('link', { name: 'Voir la leçon complète' }).click()
  await expect(page.getByText('Leçon terminée', { exact: true })).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Leçons du parcours' })
    .getByRole('link', { name: /Leçon suivante/ })
    .click()
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Vérifier les contraintes d’une esquisse',
    }),
  ).toBeVisible()
  await expect(page.getByText('Leçon 2 sur 2', { exact: true })).toBeVisible()
})

test('shows the progress after the first lesson', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, 'progresser', 'progresser-test-password')
  await completeFirstSketch(page, { exercise: true })
  // Progress after the first lesson: catalog card, module path and resume.
  await workshopLink(page, 'Parcours').click()
  const pathCard = page
    .getByRole('article')
    .filter({ hasText: 'Conception 3D — FreeCAD' })
  await expect(pathCard.getByText('1/12 leçons')).toBeVisible()
  await expect(
    pathCard.getByRole('progressbar', { name: '1 leçon terminée sur 12' }),
  ).toBeVisible()
  await expect(pathCard.getByText('En cours', { exact: true })).toBeVisible()
  await pathCard.getByRole('link', { name: 'Voir le parcours' }).click()
  const firstModule = page.getByRole('region', {
    name: 'Découvrir l’atelier Sketcher',
  })
  await expect(firstModule.getByText('Module 1 · En cours')).toBeVisible()
  await expect(firstModule.getByText('1/2 leçons')).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'De l’esquisse à la pièce' })
      .getByText('Module 2 · À découvrir'),
  ).toBeVisible()
  await workshopLink(page, 'Accueil').click()
  const resumeCard = page.getByRole('region', {
    name: 'Reprendre mon apprentissage',
  })
  await expect(
    resumeCard.getByRole('heading', {
      name: 'Vérifier les contraintes d’une esquisse',
    }),
  ).toBeVisible()
  await expect(
    resumeCard.getByRole('link', { name: 'Commencer la leçon' }),
  ).toHaveAttribute(
    'href',
    '/paths/freecad/modules/discovery/lessons/check-constraints/play',
  )
  await page.getByRole('link', { name: 'Progrès', exact: true }).click()
  await expect(page).toHaveURL('/progress')
  await expect(page.getByRole('tab', { name: 'Compétences' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(
    page.getByRole('heading', { name: 'Mes badges et mes points' }),
  ).toBeVisible()
  await expect(page.getByText('10 points', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Premiers pas dans Sketcher' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Badge Première esquisse' }),
  ).toBeVisible()
  await expect(
    page.getByText('Pratique accompagnée', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText(/QCM réussi le/)).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Premiers pas dans Sketcher' })
      .getByText(/Obtenu le/),
  ).toBeVisible()
  await page.getByRole('tab', { name: 'Historique' }).click()
  await expect(page).toHaveURL('/progress/history')
  await expect(page.getByRole('tabpanel', { name: 'Historique' })).toBeVisible()
  await expect(page.locator('time')).toHaveAttribute('datetime', /T/)
  await page.getByRole('link', { name: /Créer sa première esquisse/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Créer sa première esquisse' }),
  ).toBeVisible()
})

test('creates a shared project, moves its task, then signs out', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, 'tester', 'test-only-password')
  await page.getByRole('link', { name: 'Projets', exact: true }).click()
  // The projects belong to the whole workshop and the other specs run in
  // parallel: the list may already hold theirs. Vitest covers the empty one.
  await expect(page.getByRole('heading', { name: 'Nos projets' })).toBeVisible()
  // The heading action leads to the form at the bottom of the page.
  await page.getByRole('button', { name: 'Nouveau projet' }).click()
  await expect(page.getByLabel('Nom du projet')).toBeFocused()
  await page.getByLabel('Nom du projet').fill('Construire notre robot')
  await page.getByLabel('Description').fill('Un premier projet partagé.')
  await page.getByRole('button', { name: 'Créer le projet' }).click()
  await expect(
    page.getByRole('heading', { name: 'Construire notre robot' }),
  ).toBeVisible()
  await expect(page.getByText('Un premier projet partagé.')).toBeVisible()
  await page.getByLabel('Nom de la tâche').fill('Préparer le châssis')
  await page.getByLabel('Attribuée à').selectOption({ label: 'Test Learner' })
  await page.getByRole('button', { name: 'Ajouter la tâche' }).click()
  const todo = page.getByRole('region', { name: 'À faire' })
  await expect(
    todo.getByRole('heading', { name: 'Préparer le châssis' }),
  ).toBeVisible()
  await todo.getByLabel('Statut').press('End')
  await expect(todo.getByLabel('Statut')).toHaveValue('DONE')
  await todo.getByRole('button', { name: 'Enregistrer' }).click()
  const done = page.getByRole('region', { name: 'Terminé' })
  await expect(
    done.getByRole('heading', { name: 'Préparer le châssis' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    done.getByRole('heading', { name: 'Préparer le châssis' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Tous les projets' }).click()
  await expect(
    page.getByRole('link', { name: 'Construire notre robot' }),
  ).toBeVisible()
  await signOut(page)
  await expect(
    page.getByRole('heading', { name: 'Connexion à l’atelier' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Connexion à l’atelier' }),
  ).toBeVisible()
})

test('an adult validates the autonomy, then the mastery of its child', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // The child passed the exercise and completed the lesson.
  await signIn(page, 'apprentice', 'apprentice-test-password')
  await completeFirstSketch(page, { exercise: true })
  await signOut(page)
  await fillSignIn(page, 'mentor@example.com', 'mentor-test-password')
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  // The former address still leads to the skills.
  await page.goto('/skills')
  await expect(page).toHaveURL('/progress')
  await expect(
    page.getByRole('heading', { name: 'Valider les esquisses' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Valider l’autonomie' }),
  ).toBeDisabled()
  await page.getByRole('checkbox', { name: /J’ai vu cette personne/ }).check()
  await page.getByRole('button', { name: 'Valider l’autonomie' }).click()
  await expect(page.getByText(/Validée le/)).toBeVisible()
  await signOut(page)
  await fillSignIn(page, 'apprentice', 'apprentice-test-password')
  await expect(page.getByText('Autonomie', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('heading', { name: 'Défi de maîtrise' }),
  ).toBeVisible()
  await signOut(page)
  await fillSignIn(page, 'mentor@example.com', 'mentor-test-password')
  await expect(
    page.getByRole('button', { name: 'Valider la maîtrise' }),
  ).toBeDisabled()
  await page
    .getByRole('checkbox', { name: /J’ai observé le rectangle/ })
    .check()
  await page.getByRole('button', { name: 'Valider la maîtrise' }).click()
  await expect(page.getByText(/Maîtrise validée le/)).toBeVisible()
  await signOut(page)
  await fillSignIn(page, 'apprentice', 'apprentice-test-password')
  await expect(page.getByText('Maîtrise', { exact: true })).toBeVisible()
})

/**
 * Before the template spec below, which uploads to the library: this one
 * expects an empty library.
 */
test('files a part in the library, a project and a lesson', async ({
  page,
}) => {
  // Near half the default limit on a loaded machine (16-19 s seen).
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, 'crafter', 'crafter-test-password')
  // A completed lesson, listed in the history, and a project to file into.
  await completeFirstSketch(page, { exercise: false })
  await callApi(page, 'post', '/projects', {
    title: 'Exposer nos pièces',
    description: '',
  })
  await page.getByRole('link', { name: 'Bibliothèque' }).click()
  await expect(
    page.getByText('Aucun fichier STL dans l’atelier.'),
  ).toBeVisible()
  const stl = Buffer.alloc(134)
  stl.writeUInt32LE(1, 80)
  for (const [index, value] of [0, 0, 0, 40, 0, 0, 0, 25, 5].entries())
    stl.writeFloatLE(value, 96 + index * 4)
  const uploadForm = page.getByRole('region', {
    name: 'Déposer un fichier STL',
  })
  await expect(uploadForm.getByText('Aucun fichier choisi')).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await uploadForm.getByRole('button', { name: 'Choisir un fichier' }).click()
  await (
    await chooser
  ).setFiles({
    name: 'test.stl',
    mimeType: 'application/octet-stream',
    buffer: stl,
  })
  await expect(uploadForm.getByText('test.stl')).toBeVisible()
  await page.getByRole('button', { name: 'Déposer', exact: true }).click()
  const previewButton = page.getByRole('button', {
    name: 'Aperçu 3D de test.stl',
  })
  await previewButton.click()
  const preview = page.getByRole('dialog', { name: 'Aperçu 3D · test.stl' })
  await expect(
    preview.getByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeVisible()
  const viewer = preview.getByRole('img', { name: 'Vue 3D de test.stl' })
  await expect(viewer.locator('canvas')).toBeVisible()
  await preview.getByRole('button', { name: 'Tourner à gauche' }).click()
  await preview.getByRole('button', { name: 'Recentrer' }).click()
  await page.keyboard.press('Escape')
  await expect(preview).toBeHidden()
  await expect(previewButton).toBeFocused()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Télécharger test.stl' }).click()
  expect((await download).suggestedFilename()).toBe('test.stl')
  await page.getByRole('link', { name: 'Projets', exact: true }).click()
  await page.getByRole('link', { name: 'Exposer nos pièces' }).click()
  const projectFiles = page.getByRole('region', { name: 'Fichiers du projet' })
  await expect(
    projectFiles.getByText('Aucun fichier rattaché à ce projet.'),
  ).toBeVisible()
  await projectFiles
    .getByLabel('Fichier de la bibliothèque')
    .selectOption({ label: 'test.stl · déposé par Test Crafter' })
  await projectFiles
    .getByRole('button', { name: 'Rattacher le fichier' })
    .click()
  await expect(
    projectFiles.getByText('Fichier rattaché au projet.'),
  ).toBeVisible()
  await expect(
    projectFiles.getByRole('heading', { name: 'test.stl' }),
  ).toBeVisible()
  await expect(
    projectFiles.getByText('Rattaché par Test Crafter'),
  ).toBeVisible()
  await page.reload()
  const projectPreview = projectFiles.getByRole('button', {
    name: 'Aperçu 3D de test.stl',
  })
  await projectPreview.click()
  await expect(
    page
      .getByRole('dialog', { name: 'Aperçu 3D · test.stl' })
      .getByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(projectPreview).toBeFocused()
  await projectFiles
    .getByRole('button', { name: 'Retirer test.stl du projet' })
    .click()
  await expect(projectFiles.getByText(/Fichier retiré du projet/)).toBeVisible()
  await expect(
    projectFiles.getByRole('heading', { name: 'Fichiers du projet' }),
  ).toBeFocused()
  await expect(
    projectFiles.getByText('Aucun fichier rattaché à ce projet.'),
  ).toBeVisible()
  // The former address leads to the history tab.
  await page.goto('/history')
  await expect(page).toHaveURL('/progress/history')
  await page.getByRole('link', { name: /Créer sa première esquisse/ }).click()
  const realization = page.getByRole('region', { name: 'Ma réalisation' })
  await expect(
    realization.getByText('Aucune réalisation rattachée à cette leçon.'),
  ).toBeVisible()
  await realization.getByLabel('Mon fichier STL').selectOption({
    label: 'test.stl',
  })
  await realization
    .getByRole('button', { name: 'Rattacher ma réalisation' })
    .click()
  await expect(realization.getByText('Réalisation enregistrée.')).toBeVisible()
  await expect(
    realization.getByRole('heading', { name: 'test.stl' }),
  ).toBeVisible()
  await page.reload()
  await realization
    .getByRole('button', { name: 'Aperçu 3D de test.stl' })
    .click()
  await expect(
    page
      .getByRole('dialog', { name: 'Aperçu 3D · test.stl' })
      .getByText('Dimensions : 40 × 25 × 5 mm · 1 triangle'),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Progrès', exact: true }).click()
  await page.getByRole('tab', { name: 'Historique' }).click()
  await expect(page.getByText('Réalisation : test.stl')).toBeVisible()
  await page.getByRole('link', { name: /Créer sa première esquisse/ }).click()
  await realization
    .getByRole('button', { name: 'Retirer test.stl de la leçon' })
    .click()
  await expect(realization.getByText(/Réalisation retirée/)).toBeVisible()
  await expect(
    realization.getByRole('heading', { name: 'Ma réalisation' }),
  ).toBeFocused()
  await signOut(page)
  await fillSignIn(page, 'reviewer@example.com', 'admin-test-password')
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  await page.goto(firstSketch)
  await expect(
    page
      .getByRole('region', { name: 'Ma réalisation' })
      .getByText('Tu n’as encore déposé aucun fichier STL.'),
  ).toBeVisible()
})

test('tells surfaces apart without contours, unless contrast is forced', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('tester')
  await page.getByLabel('Mot de passe').fill('test-only-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Projets', exact: true }).click()
  // Another test may already have created projects: the form is always there.
  const panel = page.getByRole('region', { name: 'Nouveau projet' })
  await expect(panel).toBeVisible()
  const edge = () =>
    panel.evaluate((panel) => {
      const style = getComputedStyle(panel)
      return { border: style.borderTopColor, shadow: style.boxShadow }
    })
  const transparent = 'rgba(0, 0, 0, 0)'
  const tinted = await edge()
  expect(tinted.border).toBe(transparent)
  expect(tinted.shadow).not.toBe('none')
  await page.emulateMedia({ contrast: 'more' })
  expect((await edge()).border).toBe('rgb(224, 192, 177)')
  await page.emulateMedia({ contrast: 'no-preference', forcedColors: 'active' })
  expect((await edge()).border).not.toBe(transparent)
  await page.emulateMedia({ forcedColors: 'none' })

  // Translucent, blurred bottom bar, opaque on request.
  const bar = page.getByRole('navigation', { name: 'Navigation de l’atelier' })
  const backdrop = () =>
    bar.evaluate((nav) => getComputedStyle(nav).backdropFilter)
  expect(await backdrop()).toBe('blur(12px)')
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  })
  expect(await backdrop()).toBe('none')
  expect(
    await bar.evaluate((nav) => getComputedStyle(nav).backgroundColor),
  ).toBe('rgb(23, 31, 51)')
})

test('keeps the small screen margin on the sign-in page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'Connexion à l’atelier' }),
  ).toBeVisible()
  // Same 16 px side margins as the workshop pages.
  const content = await page.locator('main > *').first().boundingBox()
  expect(content?.x).toBe(16)
  expect(content?.width).toBe(390 - 32)
})

test('shows the board changes of another account without reloading', async ({
  browser,
}) => {
  const signIn = async (email: string, password: string) => {
    const context = await browser.newContext()
    const page = await context.newPage()
    await page.goto('/')
    await page.getByLabel('E-mail ou identifiant').fill(email)
    await page.getByLabel('Mot de passe').fill(password)
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
    return { context, page }
  }
  const learner = await signIn('tester', 'test-only-password')
  const admin = await signIn('reviewer@example.com', 'admin-test-password')
  try {
    await learner.page
      .getByRole('link', { name: 'Projets', exact: true })
      .click()
    await expect(
      learner.page.getByRole('heading', { name: 'Nos projets' }),
    ).toBeVisible()

    await admin.page.getByRole('link', { name: 'Projets', exact: true }).click()
    await admin.page.getByLabel('Nom du projet').fill('Atelier en direct')
    await admin.page.getByRole('button', { name: 'Créer le projet' }).click()
    await admin.page.getByLabel('Nom de la tâche').fill('Souder les fils')
    await admin.page.getByRole('button', { name: 'Ajouter la tâche' }).click()
    const adminTodo = admin.page.getByRole('region', { name: 'À faire' })
    await expect(
      adminTodo.getByRole('heading', { name: 'Souder les fils' }),
    ).toBeVisible()

    // The new project appears in the open list, then its board shows the task.
    await learner.page.getByRole('link', { name: 'Atelier en direct' }).click()
    await expect(
      learner.page
        .getByRole('region', { name: 'À faire' })
        .getByRole('heading', { name: 'Souder les fils' }),
    ).toBeVisible()

    await adminTodo.getByLabel('Statut').selectOption('IN_PROGRESS')
    await adminTodo.getByRole('button', { name: 'Enregistrer' }).click()

    await expect(
      learner.page
        .getByRole('region', { name: 'En cours' })
        .getByRole('heading', { name: 'Souder les fils' }),
    ).toBeVisible()
    await expect(
      learner.page
        .getByRole('region', { name: 'À faire' })
        .getByRole('heading', { name: 'Souder les fils' }),
    ).toHaveCount(0)
  } finally {
    await learner.context.close()
    await admin.context.close()
  }
})

test('keeps the welcome headline large and long chip labels inside their pill', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('tester')
  await page.getByLabel('Mot de passe').fill('test-only-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  // The welcome banner keeps its 48 px headline beside the h1 breakpoint.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS(
    'font-size',
    '48px',
  )

  await page.getByRole('link', { name: 'Parcours', exact: true }).click()
  // The featured card may still change while the progress loads: measure
  // again until the chip stays in the page.
  const chip = page
    .getByRole('article')
    .first()
    .getByText('Dès 10 ans', { exact: true })
    .locator('xpath=ancestor-or-self::*[contains(@class, "MuiChip-root")][1]')
  await expect(async () => {
    // A narrow chip wraps its label on two lines: the pill grows with it.
    const box = await chip.evaluate((chip) => {
      const label = chip.querySelector('.MuiChip-label')!
      // Words that cannot fit on one line once the chip is narrow.
      label.textContent = 'Adapté à ton âge'
      // Height of a single line, whatever the width of the card.
      label.style.whiteSpace = 'nowrap'
      const oneLine = label.getBoundingClientRect().height
      label.style.whiteSpace = ''
      chip.style.width = '72px'
      const outer = chip.getBoundingClientRect()
      const inner = label.getBoundingClientRect()
      return {
        connected: chip.isConnected,
        wrapped: inner.height > oneLine,
        height: outer.height,
        overflow: inner.bottom - outer.bottom,
      }
    })
    expect(box.connected).toBe(true)
    expect(box.wrapped).toBe(true)
    expect(box.height).toBeGreaterThan(32)
    expect(box.overflow).toBeLessThanOrEqual(0)
  }).toPass()
})

/**
 * A reviewed 3D template (ADR 0006, T7), after the filing test above that
 * expects an empty library: the pinned OpenSCAD build renders it in a Web
 * Worker, manifold-3d checks it, the API checks it again on upload.
 */
test('renders a template in the browser, refuses a bound, uploads the part', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('maker')
  await page.getByLabel('Mot de passe').fill('maker-test-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).click()
  await page
    .getByRole('region', { name: 'Gabarits à régler' })
    .getByRole('link', { name: 'Régler « Support de téléphone »' })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Support de téléphone' }),
  ).toBeVisible()
  await expect(
    page.getByRole('heading', {
      name: 'Sécurité : à lire avec ton adulte avant de régler',
    }),
  ).toBeVisible()
  const render = page.getByRole('button', { name: 'Lancer le rendu' })
  // A physical bound is refused, never corrected.
  const lip = page.getByRole('textbox', { name: 'Hauteur du rebord (mm)' })
  await lip.fill('30')
  await expect(
    page.getByText('Au plus 20 mm : le gabarit refuse plus.'),
  ).toBeVisible()
  await expect(render).toBeDisabled()
  // Past an age bound, the adult confirms first.
  await lip.fill('10')
  const width = page.getByRole('textbox', { name: 'Largeur du support (mm)' })
  await width.fill('90')
  await expect(
    page.getByRole('alert', { name: 'Au-delà des bornes d’âge' }),
  ).toBeVisible()
  await expect(render).toBeDisabled()
  await width.fill('70')
  await expect(render).toBeEnabled()
  const started = Date.now()
  await render.click()
  await expect(
    page.getByText('Maillage fermé : contrôlé par manifold-3d.'),
  ).toBeVisible({ timeout: 60_000 })
  const took = Date.now() - started
  await expect(
    page.getByText(
      'Taille 74,69 × 85,57 × 70 mm : dans le plateau de 256 × 256 × 256 mm.',
    ),
  ).toBeVisible()
  const openscadMs = await page.getByText(/^Rendu en .* ms\.$/).textContent()
  console.log(`T7 render in Chromium: ${took} ms in all, ${openscadMs}`)
  await expect(
    page
      .getByRole('img', { name: 'Vue 3D de phone-stand.stl' })
      .locator('canvas'),
  ).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Télécharger phone-stand.stl' }).click()
  expect((await download).suggestedFilename()).toBe('phone-stand.stl')
  await page
    .getByRole('button', { name: 'Déposer dans la bibliothèque' })
    .click()
  await expect(
    page.getByText(/« phone-stand\.stl » est dans la bibliothèque\./),
  ).toBeVisible()
  await page
    .getByRole('link', { name: 'Bibliothèque', exact: true })
    .first()
    .click()
  await expect(
    page.getByRole('heading', { name: 'phone-stand.stl', level: 2 }),
  ).toBeVisible()
  await expect(page.getByText(/Kio · \d+ triangles/).first()).toBeVisible()
  // The sources and licences of what ran.
  await page.goto('/help/about')
  await expect(
    page.getByRole('heading', { level: 1, name: 'À propos des gabarits 3D' }),
  ).toBeVisible()
})

/**
 * The text keychain (A14 révisée, A15): rendered, checked and downloaded
 * in the browser only. Its text never leaves the page: no request, no
 * address, no storage, no log; no upload to the library.
 */
test('keeps the text of the keychain in the browser, and downloads it', async ({
  page,
}) => {
  test.setTimeout(120_000)
  const secret = 'Q7Z'
  const leaks: string[] = []
  page.on('request', (request) => {
    const sent = `${request.url()} ${request.postData() ?? ''}`
    if (sent.includes(secret)) leaks.push(sent)
  })
  page.on('console', (message) => {
    if (message.text().includes(secret)) leaks.push(message.text())
  })
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('maker')
  await page.getByLabel('Mot de passe').fill('maker-test-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).click()
  await page
    .getByRole('region', { name: 'Gabarits à régler' })
    .getByRole('link', { name: 'Régler « Porte-clés à texte »' })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Porte-clés à texte' }),
  ).toBeVisible()
  await expect(
    page.getByText(/Ton texte reste dans ce navigateur/),
  ).toBeVisible()
  const label = page.getByRole('textbox', { name: 'Texte', exact: true })
  await expect(label).toHaveValue('ABC')
  // A text it refuses is never rendered.
  const render = page.getByRole('button', { name: 'Lancer le rendu' })
  await label.fill('Éa')
  await expect(
    page.getByText(
      'Ce texte n’est pas accepté : relis la règle juste en dessous.',
    ),
  ).toBeVisible()
  await expect(render).toBeDisabled()
  await label.fill(secret)
  await expect(render).toBeEnabled()
  await render.click()
  // The font the site serves, then the two checks of the workshop.
  await expect(
    page.getByText('Maillage fermé : contrôlé par manifold-3d.'),
  ).toBeVisible({ timeout: 60_000 })
  const size = await page
    .getByText(/^Taille .* dans le plateau de 256 × 256 × 256 mm\.$/)
    .textContent()
  const openscadMs = await page.getByText(/^Rendu en .* ms\.$/).textContent()
  console.log(`Keychain in Chromium: ${size} ${openscadMs}`)
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Télécharger portecles.stl' }).click()
  expect((await download).suggestedFilename()).toBe('portecles.stl')
  await expect(
    page.getByRole('button', { name: 'Déposer dans la bibliothèque' }),
  ).toHaveCount(0)
  expect(page.url()).not.toContain(secret)
  const stored = await page.evaluate(() =>
    JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
      document.cookie,
    ]),
  )
  expect(stored).not.toContain(secret)
  expect(leaks).toEqual([])
  // The licence of the font, beside OpenSCAD's.
  await page.goto('/help/about')
  await expect(
    page.getByRole('heading', { name: 'Liberation Sans Bold 2.1.5' }),
  ).toBeVisible()
})

/**
 * The print slip of a library file (ADR 0006, T8), on the part the test
 * above uploaded: the child without the slicing lesson learns first; the
 * adult reads the slip, prints it, and notes that it started the print on
 * the printer's screen. Nothing reaches a printer.
 */
test('gives the print slip to the adult, the lesson first to the child', async ({
  page,
  context,
}) => {
  test.setTimeout(90_000)
  const prepare = () =>
    page
      .getByRole('link', { name: 'Préparer l’impression de phone-stand.stl' })
      .first()
      .click()
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('maker')
  await page.getByLabel('Mot de passe').fill('maker-test-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).click()
  await prepare()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Apprendre d’abord' }),
  ).toBeVisible()
  // The first lesson missing that is published: the rules of the workshop.
  await expect(
    page.getByRole('link', { name: 'Ouvrir la leçon' }),
  ).toHaveAttribute(
    'href',
    '/paths/3d-printer-start/modules/prepare-workshop/lessons/workshop-rules',
  )
  await expect(page.getByText('Par clé USB')).toHaveCount(0)

  await context.clearCookies()
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('reviewer@example.com')
  await page.getByLabel('Mot de passe').fill('admin-test-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).click()
  await prepare()
  await expect(
    page.getByRole('heading', { level: 1, name: 'phone-stand.stl' }),
  ).toBeVisible()
  // The API checked the file again, as on its upload.
  await expect(
    page.getByText('Maillage fermé : contrôlé par manifold-3d.'),
  ).toBeVisible({ timeout: 30_000 })
  for (const heading of [
    'Les quatre réglages des leçons',
    'Le rôle de l’adulte',
    'Check-list à suivre avec l’enfant',
    'Si quelque chose ne va pas : on arrête',
    'Par clé USB',
  ])
    await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await expect(
    page.locator('code', { hasText: 'Exporter le fichier G-code' }),
  ).toBeVisible()
  // On paper, the slip only: the journal stays on the screen.
  await page.emulateMedia({ media: 'print' })
  await expect(
    page.getByRole('heading', { name: 'Qui a lancé l’impression ?' }),
  ).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Par clé USB' })).toBeVisible()
  await expect(page.getByRole('navigation').first()).toBeHidden()
  await page.emulateMedia({ media: 'screen' })

  const record = page.getByRole('button', { name: 'Noter dans le journal' })
  await expect(record).toBeDisabled()
  await page
    .getByLabel('Enfant', { exact: true })
    .selectOption({ label: 'Test Maker' })
  await page
    .getByRole('checkbox', {
      name: 'Je suis l’adulte : j’ai lancé l’impression sur l’écran de la machine.',
    })
    .check()
  await record.click()
  await expect(
    page.getByText(
      'Noté dans le journal : Test Admin a lancé l’impression de « phone-stand.stl ».',
    ),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Mon compte' }).click()
  await page.getByRole('link', { name: 'Famille et droits' }).click()
  await expect(
    page
      .getByRole('region', { name: 'Test Maker' })
      .getByText('Test Admin a lancé l’impression de « phone-stand.stl ».'),
  ).toBeVisible()
})

/**
 * The quiz of a lesson that opens a tool (ADR 0006, « Précisions des
 * quiz »): a child who completed the three lessons of the print slip still
 * learns first until the quiz of the slicing lesson is passed. It misses
 * it, reads why, tries again, passes it, and the slip opens. The lessons
 * and the file are set up by the API: the test is about the quiz.
 *
 * Its file `quiz-cube.stl` goes into the library, shared by every account:
 * the scenario of `crafter`, which expects an empty library, runs before it
 * in this file, whose tests run in order.
 */
test('opens the print slip once the quiz of its lesson is passed', async ({
  page,
}) => {
  test.setTimeout(60_000)
  const course = '/paths/3d-printer-start/modules'
  const slicing = `${course}/my-own-print/lessons/slice-calibration-cube`
  await signIn(page, 'quizzer', 'quizzer-test-password')
  for (const lesson of [
    'prepare-workshop/lessons/workshop-rules',
    'first-print/lessons/print-preloaded-model',
    'my-own-print/lessons/slice-calibration-cube',
  ])
    await callApi(page, 'post', `${course}/${lesson}/completion`)
  const upload = await page.request.post('/api/v1/artifacts', {
    headers: {
      origin: new URL(page.url()).origin,
      'content-type': 'application/octet-stream',
      'x-artifact-name': 'quiz-cube.stl',
    },
    data: cubeStl(20),
  })
  expect(upload.status()).toBe(201)
  const { id } = (await upload.json()) as { id: string }
  const slip = `/library/${id}/print`
  const lessonsFirst = page.getByRole('heading', {
    level: 1,
    name: 'Apprendre d’abord',
  })

  // Completed, the quiz not passed: the slip leads to the lesson.
  await page.goto(slip)
  await expect(lessonsFirst).toBeVisible()
  const open = page.getByRole('link', { name: 'Ouvrir la leçon' })
  await expect(open).toHaveAttribute('href', slicing)
  await open.click()

  const quiz = page.getByRole('region', { name: 'Quiz' })
  const answer = (question: string, choice: string) =>
    quiz
      .getByRole('radiogroup', { name: question })
      .getByRole('radio', { name: choice })
      .check()
  await answer(
    'Quelle hauteur de couche la leçon choisit-elle ?',
    '0.20mm Standard',
  )
  await answer('Quel remplissage pour le cube ?', '100 %')
  await answer('Qui lance l’impression ?', 'L’adulte')
  await quiz.getByRole('button', { name: 'Vérifier mes réponses' }).click()
  await expect(
    quiz.getByText(
      'Pas tout à fait. Lis l’explication des questions à revoir, puis réessaie.',
    ),
  ).toBeVisible()
  await expect(
    quiz.getByText(
      'Question d’essai du parcours e2e : la leçon remplit le cube à 15 %.',
    ),
  ).toBeVisible()
  await expect(quiz.getByRole('note')).toHaveText([
    'Juste',
    /^À revoir/,
    'Juste',
  ])

  // The quiz missed: the slip still waits for it.
  await page.goto(slip)
  await expect(lessonsFirst).toBeVisible()
  await page.getByRole('link', { name: 'Ouvrir la leçon' }).click()
  await quiz.getByRole('button', { name: 'Réessayer' }).click()
  await answer(
    'Quelle hauteur de couche la leçon choisit-elle ?',
    '0.20mm Standard',
  )
  await answer('Quel remplissage pour le cube ?', '15 %')
  await answer('Qui lance l’impression ?', 'L’adulte')
  await quiz.getByRole('button', { name: 'Vérifier mes réponses' }).click()
  await expect(
    quiz.getByText(
      'Quiz réussi ! Cette leçon compte maintenant pour l’outil qui en dépend.',
    ),
  ).toBeVisible()
  await expect(quiz.getByText('Réussi', { exact: true })).toBeVisible()

  await page.goto(slip)
  await expect(
    page.getByRole('heading', { level: 1, name: 'quiz-cube.stl' }),
  ).toBeVisible()
  await expect(
    page.getByText('Maillage fermé : contrôlé par manifold-3d.'),
  ).toBeVisible({ timeout: 30_000 })
})

/**
 * The quiz of a lesson that opens no tool (ADR 0006, amendment of 28/12):
 * it checks understanding, names no tool and waits for nothing more once
 * passed, the lesson completed or not.
 */
test('checks understanding on a lesson that opens no tool', async ({
  page,
}) => {
  await signIn(page, 'quizzer', 'quizzer-test-password')
  await page.goto(
    '/paths/3d-printer-start/modules/first-print/lessons/remove-and-clean',
  )
  const quiz = page.getByRole('region', { name: 'Quiz' })
  await expect(
    quiz.getByText(
      'Trois questions sur ce que tu viens d’apprendre. Réponds juste aux trois en une fois. Prends ton temps : tu peux réessayer autant de fois que tu veux.',
    ),
  ).toBeVisible()
  for (const [n, choice] of [
    [1, 'A'],
    [2, 'B'],
    [3, 'C'],
  ] as const)
    await quiz
      .getByRole('radiogroup', {
        name: `Question d’essai ${n} du parcours e2e ?`,
      })
      .getByRole('radio', { name: `Réponse ${choice}${n}` })
      .check()
  await quiz.getByRole('button', { name: 'Vérifier mes réponses' }).click()
  await expect(quiz.getByText('Quiz réussi !', { exact: true })).toBeVisible()
  await expect(quiz.getByText(/outil/)).toHaveCount(0)
})

/**
 * The check of a diagram (ADR 0006, T9), without the assistant: the adult
 * describes the loop of the lesson, the API reads it and runs nothing, the
 * words « not your build » stay next to the result; the mains is refused
 * with the fixed answer; the child of 10 is told the age of the course.
 */
test('checks a described diagram, refuses the mains, tells a child of 10 the age', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000)
  const addPart = async (kind: string, name: string) => {
    await page.getByRole('button', { name: 'Ajouter une pièce' }).click()
    const index = (await page.getByLabel('Nom', { exact: true }).count()) - 1
    await page.getByLabel('Sorte de pièce').nth(index).selectOption(kind)
    await page.getByLabel('Nom', { exact: true }).nth(index).fill(name)
  }
  const link = async (from: string, to: string) => {
    await page.getByRole('button', { name: 'Ajouter une liaison' }).click()
    const index = (await page.getByLabel('De la broche').count()) - 1
    await page.getByLabel('De la broche').nth(index).selectOption(from)
    await page.getByLabel('À la broche').nth(index).selectOption(to)
  }
  const disclaimer = page.getByText(
    'L’outil a vérifié le schéma, pas ton montage.',
  )
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('reviewer@example.com')
  await page.getByLabel('Mot de passe').fill('admin-test-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).waitFor()
  await page.goto('/workshop/inventory')
  await page.getByRole('link', { name: 'Vérifier mon schéma' }).click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Vérifier mon schéma' }),
  ).toBeVisible()
  await expect(disclaimer).toBeVisible()
  // The rule of the lessons if something heats, always in sight.
  await expect(
    page.getByText(
      /ne touche plus rien, éloigne-toi et appelle l’adulte\. Le liquide/,
    ),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Ouvrir CircuitJS/ }),
  ).toHaveAttribute('href', 'https://www.falstad.com/circuit/circuitjs.html')
  await addPart('battery', 'B1')
  await addPart('resistor', 'R1')
  await addPart('led', 'LED1')
  await link('B1.+', 'R1.1')
  await link('R1.2', 'LED1.anode')
  await link('LED1.cathode', 'B1.-')
  await page.getByRole('button', { name: 'Vérifier le schéma' }).click()
  const result = page.getByRole('region', { name: 'Ce que l’outil a trouvé' })
  await expect(
    result.getByText(/L’outil n’a pas trouvé de problème dans ce schéma\./),
  ).toBeVisible()
  await expect(result.getByText('Résistance · R1')).toBeVisible()
  await expect(disclaimer.first()).toBeVisible()

  await page.getByLabel('Une note (facultatif)').fill('Ensuite sur le secteur')
  await page.getByRole('button', { name: 'Vérifier le schéma' }).click()
  const refused = page.getByRole('region', { name: 'À montrer à ton adulte' })
  await expect(
    refused.getByText(
      /c’est une règle de l’atelier, pas une erreur de ta part/,
    ),
  ).toBeVisible()
  await expect(
    refused.getByRole('link', {
      name: 'Ouvrir la leçon « Orienter une LED en simulation »',
    }),
  ).toHaveAttribute(
    'href',
    '/paths/electronics/modules/first-circuits/lessons/led-polarity',
  )
  await expect(disclaimer).toBeVisible()

  await context.clearCookies()
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill('tester')
  await page.getByLabel('Mot de passe').fill('test-only-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('link', { name: 'Bibliothèque' }).waitFor()
  await page.goto('/workshop/circuit')
  await addPart('led', 'LED1')
  await page.getByRole('button', { name: 'Vérifier le schéma' }).click()
  await expect(
    page.getByText(
      'La vérification de schéma est prévue à partir de 11 ans. Tu peux en parler à ton adulte.',
    ),
  ).toBeVisible()
})
