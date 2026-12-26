import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The plans of projects (ADR 0006, T6). Asked for a plan, the echo model
 * of the end-to-end API (`PROMETHEE_TEST_AGENT_MODEL=echo`) lists the
 * projects, then calls `plan_propose` on the one the question names with
 * three steps: one « Je fais seul », one with the adult and one the
 * workshop refuses. Nothing is created before a click in the card
 * « À valider »; a board that moved refuses the decision (409). Each
 * scenario has an adult of its own (`start-api.mjs`): its conversation,
 * its key and its board never meet the other one.
 */
const fakeKey = 'sk-ant-FAKE-e2e-plans-000000000000000000'
const label = 'Plans E2E'

/**
 * Signs `email` in, adds a provider key, creates `project`, then asks the
 * assistant for its plan and closes the panel once the answer ended: the
 * proposal is stored.
 */
async function proposePlan(
  page: Page,
  { email, password, project }: Record<string, string>,
) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(email)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()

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

  await page.goto('/projects')
  await page.getByLabel('Nom du projet').fill(project)
  await page.getByRole('button', { name: 'Créer le projet' }).click()
  await expect(
    page.getByRole('heading', { name: project, level: 1 }),
  ).toBeVisible()
  const board = page.getByRole('region', { name: 'Tâches' })
  await expect(board.getByText('Aucune tâche.')).toHaveCount(3)

  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
  await panel.getByLabel('Clé').selectOption({ label })
  await panel
    .getByLabel('Ta question')
    .fill(`Propose-moi un plan pour le projet ${project}`)
  await panel.getByRole('button', { name: 'Envoyer' }).click()
  const log = panel.getByRole('log')
  // The last words of the answer: the turn ended, its proposal stored.
  await expect(
    log.getByText(/elles attendent dans la carte « À valider »/),
  ).toBeVisible({ timeout: 15_000 })
  await expect(
    log.getByText(
      '2 étapes attendent dans la carte « À valider » du projet. Rien n’est ajouté sans un clic.',
    ),
  ).toBeVisible()
  await expect(
    log.getByText('1 étape refusée par l’atelier. Parles-en avec ton adulte.'),
  ).toBeVisible()
  await panel.getByRole('button', { name: 'Fermer l’assistant' }).click()
  return { board, card: page.getByRole('region', { name: 'À valider' }) }
}

test('a parent validates part of a plan', async ({ page }) => {
  test.setTimeout(60_000)
  const { board, card } = await proposePlan(page, {
    email: 'planner@example.com',
    password: 'planner-test-password',
    project: 'Veilleuse plan e2e',
  })

  // The proposal waits in the card; no task exists yet.
  const draw = card.getByRole('checkbox', {
    name: 'Ajouter « Dessiner le boîtier de la veilleuse »',
  })
  await expect(draw).not.toBeChecked()
  await expect(
    card.getByRole('checkbox', {
      name: 'Ajouter « Brancher la veilleuse sur le secteur 230 V »',
    }),
  ).toBeDisabled()
  await expect(
    card.getByText(
      'Refusée par l’atelier : plus de 24 V, prise de courant ou secteur (230 V).',
    ),
  ).toBeVisible()
  await expect(board.getByText('Aucune tâche.')).toHaveCount(3)

  // Only the step ticked is added, with the mode of the API.
  await draw.check()
  await card.getByRole('button', { name: 'Valider ma sélection' }).click()
  await expect(card.getByText('1 tâche ajoutée au projet.')).toBeVisible()
  const added = board.getByRole('region', {
    name: 'Dessiner le boîtier de la veilleuse',
  })
  await expect(added.getByText('Je fais seul')).toBeVisible()
  await expect(added.getByText('Phase : Préparer')).toBeVisible()
  await expect(
    board.getByRole('region', { name: 'Souder les fils de la LED' }),
  ).toHaveCount(0)
})

test('a parent meets a board that moved since the plan', async ({ page }) => {
  test.setTimeout(60_000)
  const { board, card } = await proposePlan(page, {
    email: 'replanner@example.com',
    password: 'replanner-test-password',
    project: 'Veilleuse replan e2e',
  })

  // A task added by hand after the proposal: the board moved.
  await page.getByLabel('Nom de la tâche').fill('Acheter des piles')
  await page.getByRole('button', { name: 'Ajouter la tâche' }).click()
  await expect(
    board.getByRole('region', { name: 'Acheter des piles' }),
  ).toBeVisible()
  await card
    .getByRole('checkbox', { name: 'Ajouter « Souder les fils de la LED »' })
    .check()
  await card.getByRole('button', { name: 'Valider ma sélection' }).click()
  await expect(
    card.getByText(/Le projet a changé depuis cette proposition/),
  ).toBeVisible()
  await expect(
    board.getByRole('region', { name: 'Souder les fils de la LED' }),
  ).toHaveCount(0)
  await card.getByRole('button', { name: 'Écarter la proposition' }).click()
  await expect(
    card.getByText('Proposition écartée : aucune tâche ajoutée.'),
  ).toBeVisible()
  await expect(card.getByRole('checkbox')).toHaveCount(0)
})
