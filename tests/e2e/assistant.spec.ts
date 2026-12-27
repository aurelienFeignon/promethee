import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The adult's assistant (ADR 0006, T3 and T4). The API of the end-to-end
 * tests checks keys with its stand-in verifier and answers with its echo
 * model (`PROMETHEE_TEST_AGENT_MODEL=echo`): no call leaves the machine.
 * Asked what a project lacks, the echo model calls the read tools.
 */
const fakeKey = 'sk-ant-FAKE-e2e-assistant-0000000000000'
const label = 'Assistant E2E'

async function signIn(page: Page, identifier: string, password: string) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(identifier)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

async function addKey(page: Page, password = 'admin-test-password') {
  await page.getByRole('link', { name: 'Assistant : ajouter une clé' }).click()
  await page.getByLabel('Nom de la clé').fill(label)
  await page.getByLabel('Clé d’API').fill(fakeKey)
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirme ton mot de passe' })
  await dialog.getByLabel('Mot de passe').fill(password)
  await dialog.getByRole('button', { name: 'Confirmer' }).click()
  await expect(
    page.getByText(`Clé « ${label} » vérifiée et enregistrée.`),
  ).toBeVisible()
}

/**
 * Through the API, for the adult signed in on `page`: its password
 * confirmed again, then the key `addKey` adds through the screens, and the
 * page of the keys where `addKey` ends.
 */
async function addKeyThroughApi(page: Page, password: string) {
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  const headers = { origin: new URL(page.url()).origin }
  for (const [url, data] of [
    ['/api/v1/auth/reconfirm', { password }],
    [
      '/api/v1/provider-credentials',
      { provider: 'ANTHROPIC', label, apiKey: fakeKey },
    ],
  ] as const)
    expect((await page.request.post(url, { headers, data })).ok(), url).toBe(
      true,
    )
  await page.goto('/account/assistant')
}

test('a parent talks with the assistant: the answer streams, then ends', async ({
  page,
}) => {
  await signIn(page, 'reviewer@example.com', 'admin-test-password')
  await addKey(page)

  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
  await expect(panel.getByText(/Tu parles à un programme/)).toBeVisible()
  await panel.getByLabel('Clé').selectOption({ label })
  const field = panel.getByLabel('Ta question')
  await expect(field).toBeFocused()
  await field.fill('Comment extruder une esquisse ?')
  await panel.getByRole('button', { name: 'Envoyer' }).click()

  // The answer comes piece by piece, then the turn ends.
  const log = panel.getByRole('log')
  await expect(log.getByText('Comment extruder une esquisse ?')).toBeVisible()
  await expect(panel.getByText('en train d’écrire…')).toBeVisible()
  await expect(log.getByText('simulée')).toBeVisible()
  await expect(panel.getByText('en train d’écrire…')).toHaveCount(0, {
    timeout: 15_000,
  })
  await expect(log.getByRole('listitem')).toHaveCount(2)
})

/**
 * An adult of its own (`start-api.mjs`): the conversation of the scenario
 * above never shows up in this one.
 */
test('a parent stops a turn, finds the conversation again, then clears it', async ({
  page,
}) => {
  await signIn(page, 'stopper@example.com', 'stopper-test-password')
  await addKeyThroughApi(page, 'stopper-test-password')

  // A first turn, answered to its end.
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
  await panel.getByLabel('Clé').selectOption({ label })
  const field = panel.getByLabel('Ta question')
  await field.fill('Comment extruder une esquisse ?')
  await panel.getByRole('button', { name: 'Envoyer' }).click()
  const log = panel.getByRole('log')
  await expect(log.getByRole('listitem')).toHaveCount(2, { timeout: 15_000 })
  await expect(panel.getByText('en train d’écrire…')).toHaveCount(0)

  // A second turn, stopped while it streams.
  await field.fill('Et pour une poche ?')
  await panel.getByRole('button', { name: 'Envoyer' }).click()
  const stop = panel.getByRole('button', { name: 'Arrêter' })
  await expect(stop).toBeEnabled()
  await stop.click()
  await expect(panel.getByText('Réponse interrompue')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Reprendre' })).toBeVisible()

  // After a reload, the conversation is read again from the server.
  await page.reload()
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  await expect(log.getByText('Comment extruder une esquisse ?')).toBeVisible()
  await expect(log.getByText('Et pour une poche ?')).toBeVisible()
  await expect(panel.getByText('Réponse interrompue')).toBeVisible()

  // Clearing it, then the key, leaves the account as it was.
  await panel.getByRole('button', { name: 'Effacer' }).click()
  await page
    .getByRole('dialog', { name: 'Effacer cette conversation ?' })
    .getByRole('button', { name: 'Effacer' })
    .click()
  await expect(panel.getByText('Conversation effacée.')).toBeVisible()
  await expect(log.getByRole('listitem')).toHaveCount(0)
  await panel.getByRole('button', { name: 'Fermer l’assistant' }).click()
  await page.getByRole('button', { name: `Supprimer la clé ${label}` }).click()
  await page
    .getByRole('dialog', { name: `Supprimer la clé « ${label} » ?` })
    .getByRole('button', { name: 'Supprimer' })
    .click()
  await expect(
    page.getByRole('link', { name: 'Assistant : ajouter une clé' }),
  ).toBeVisible()
})

async function createItem(page: Page, name: string, quantity: string) {
  await page.getByRole('button', { name: 'Nouvel article' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nouvel article' })
  await dialog.getByLabel('Nom de l’article').fill(name)
  await dialog.getByLabel('Catégorie').selectOption('ELECTRONICS')
  await dialog.getByLabel('Unité').selectOption('PIECE')
  await dialog.getByLabel('Quantité en stock').fill(quantity)
  await dialog.getByLabel('Seuil de stock bas').fill('1')
  await dialog.getByRole('button', { name: 'Ajouter l’article' }).click()
  await expect(
    page.getByText(`${name} ajouté à l’inventaire.`, { exact: true }),
  ).toBeVisible()
}

async function addMaterial(page: Page, name: string, quantity: string) {
  const materials = page.getByRole('region', { name: 'Matériel' })
  await materials
    .getByRole('combobox', { name: 'Article de l’inventaire' })
    .fill(name)
  await page.getByRole('option', { name: new RegExp(`^${name} · `) }).click()
  await materials.getByLabel('Quantité prévue').fill(quantity)
  await materials.getByRole('button', { name: 'Ajouter au projet' }).click()
  await expect(
    materials.getByText(`${name} ajouté au matériel du projet.`),
  ).toBeVisible()
}

test('a parent asks what a project lacks: the chips come from the API', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await signIn(page, 'builder@example.com', 'builder-test-password')
  await addKey(page, 'builder-test-password')
  await page.goto('/workshop/inventory')
  await createItem(page, 'LED tools e2e', '5')
  await createItem(page, 'Pile tools e2e', '1')
  await page.goto('/projects')
  await page.getByLabel('Nom du projet').fill('Veilleuse tools e2e')
  await page.getByRole('button', { name: 'Créer le projet' }).click()
  await expect(
    page.getByRole('heading', { name: 'Veilleuse tools e2e', level: 1 }),
  ).toBeVisible()
  await addMaterial(page, 'LED tools e2e', '2')
  await addMaterial(page, 'Pile tools e2e', '4')

  // Opened on the project, the panel is about it.
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
  await expect(
    panel.getByText('À propos de : Projet · Veilleuse tools e2e'),
  ).toBeVisible()
  await panel.getByLabel('Clé').selectOption({ label })
  await panel
    .getByLabel('Ta question')
    .fill('Il me manque quoi pour le projet Veilleuse tools e2e ?')
  await panel.getByRole('button', { name: 'Envoyer' }).click()

  // The echo model lists the projects, then calls project_missing.
  const log = panel.getByRole('log')
  await expect(
    log.getByText('A comparé le matériel à l’inventaire'),
  ).toBeVisible({ timeout: 15_000 })
  await expect(log.getByText('A consulté les projets')).toBeVisible()
  const missing = log.getByRole('list', {
    name: 'Matériel du projet, comparé à l’inventaire',
  })
  const led = missing.getByRole('listitem').filter({ hasText: 'LED tools e2e' })
  await expect(led.getByText('déjà dans ton inventaire')).toBeVisible()
  const battery = missing
    .getByRole('listitem')
    .filter({ hasText: 'Pile tools e2e' })
  await expect(battery.getByText('il te manque')).toBeVisible()
  await expect(battery.getByText(/manque 3 pièces/)).toBeVisible()
  await expect(log.getByText(/les statuts viennent de l’API/)).toBeVisible({
    timeout: 15_000,
  })

  // Read again after a reload: the calls stay, their results do not.
  await page.reload()
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  await expect(
    log.getByText('A comparé le matériel à l’inventaire'),
  ).toBeVisible()
  await expect(log.getByText('il te manque')).toHaveCount(0)
})

test('a child without the right sees the assistant closed to it', async ({
  page,
}) => {
  await signIn(page, 'tester', 'test-only-password')
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  // Nor any route of it, even granted every workshop code.
  const refused = await page.request.get('/api/v1/agent/conversations')
  expect(refused.status()).toBe(403)
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
  await expect(
    panel.getByText(
      'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.',
    ),
  ).toBeVisible()
  await expect(panel.getByLabel('Ta question')).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Assistant : ajouter une clé' }),
  ).toHaveCount(0)
})
