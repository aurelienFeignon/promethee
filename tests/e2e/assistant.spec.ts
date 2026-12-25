import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The adult's assistant (ADR 0006, T3). The API of the end-to-end tests
 * checks keys with its stand-in verifier and answers with its echo model
 * (`PROMETHEE_TEST_AGENT_MODEL=echo`): no call leaves the machine.
 */
const fakeKey = 'sk-ant-FAKE-e2e-assistant-0000000000000'
const label = 'Assistant E2E'

async function signIn(page: Page, identifier: string, password: string) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(identifier)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

async function addKey(page: Page) {
  await page.getByRole('link', { name: 'Assistant : ajouter une clé' }).click()
  await page.getByLabel('Nom de la clé').fill(label)
  await page.getByLabel('Clé d’API').fill(fakeKey)
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click()
  const dialog = page.getByRole('dialog', { name: 'Confirme ton mot de passe' })
  await dialog.getByLabel('Mot de passe').fill('admin-test-password')
  await dialog.getByRole('button', { name: 'Confirmer' }).click()
  await expect(
    page.getByText(`Clé « ${label} » vérifiée et enregistrée.`),
  ).toBeVisible()
}

test('a parent talks with the assistant, stops a turn and finds it again', async ({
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

test('a child has no assistant action', async ({ page }) => {
  await signIn(page, 'tester', 'test-only-password')
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Demander à l’assistant' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: 'Assistant : ajouter une clé' }),
  ).toHaveCount(0)
})
