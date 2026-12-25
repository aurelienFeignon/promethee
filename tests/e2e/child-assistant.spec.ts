import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * The child's assistant (ADR 0006, T5): a parent opens it to its child
 * with its own key, the child agrees, its adult types the parent code,
 * and the echo model answers (`PROMETHEE_TEST_AGENT_MODEL=echo`): no call
 * leaves the machine. Revoked, the assistant is closed to the child. The
 * guardian and the child are seeded for this spec only.
 */
const fakeKey = 'sk-ant-FAKE-e2e-child-assistant-000000'
const label = 'Clé de la famille'
const password = 'guardian-test-password'
const parentCode = '24681357'

async function signIn(page: Page, identifier: string, secret: string) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(identifier)
  await page.getByLabel('Mot de passe').fill(secret)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

/** Confirms the password when the dialog asks for it. */
async function reconfirm(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Confirme ton mot de passe' })
  await dialog.getByLabel('Mot de passe').fill(password)
  await dialog.getByRole('button', { name: 'Confirmer' }).click()
  await expect(dialog).toHaveCount(0)
}

test('a parent opens the assistant to its child, then closes it', async ({
  browser,
}) => {
  const parentContext = await browser.newContext()
  const childContext = await browser.newContext()
  const parent = await parentContext.newPage()
  const child = await childContext.newPage()

  // The parent adds its key, chooses its parent code and opens the
  // assistant to its child, in the default mode « Avec un adulte ».
  await signIn(parent, 'guardian@example.com', password)
  await parent
    .getByRole('link', { name: 'Assistant : ajouter une clé' })
    .click()
  await parent.getByLabel('Nom de la clé').fill(label)
  await parent.getByLabel('Clé d’API').fill(fakeKey)
  await parent.getByRole('button', { name: 'Vérifier et enregistrer' }).click()
  await reconfirm(parent)
  await expect(
    parent.getByText(`Clé « ${label} » vérifiée et enregistrée.`),
  ).toBeVisible()

  await parent.getByRole('button', { name: 'Mon compte' }).click()
  await parent.getByRole('link', { name: 'Famille et droits' }).click()
  await parent.getByLabel('Nouveau code parent').fill(parentCode)
  await parent.getByLabel('Confirme le code').fill(parentCode)
  await parent.getByRole('button', { name: 'Enregistrer le code' }).click()
  await expect(parent.getByText('Code parent enregistré.')).toBeVisible()

  const card = parent.getByRole('region', { name: 'Test Pupil' })
  await card.getByLabel('Clé', { exact: true }).selectOption({ label })
  await expect(
    card.getByRole('radio', { name: 'Avec un adulte' }),
  ).toBeChecked()
  await card
    .getByRole('checkbox', {
      name: 'J’ai lu ce texte et je donne mon accord pour mon enfant',
    })
    .check()
  await card.getByRole('button', { name: 'Ouvrir l’assistant' }).click()
  await expect(
    card.getByText('L’assistant est ouvert pour Test Pupil.'),
  ).toBeVisible()
  await expect(
    card.getByText(/Accord de Test Pupil : en attente/),
  ).toBeVisible()

  // The child agrees, its adult types the code, and the echo model answers
  // under the banner.
  await signIn(child, 'pupil', 'pupil-test-password')
  await child.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = child.getByRole('dialog', { name: 'Assistant' })
  await panel
    .getByRole('button', { name: 'J’ai compris, je suis d’accord' })
    .click()
  await panel.getByLabel('Code parent').fill(parentCode)
  await panel.getByRole('button', { name: 'Commencer la séance' }).click()
  await expect(
    panel.getByText(
      'Tu parles à un programme, pas à une personne. Il peut se tromper. Ton adulte peut relire cette conversation.',
    ),
  ).toBeVisible()
  // Neither key nor model for a child.
  await expect(panel.getByLabel('Modèle')).toHaveCount(0)
  await panel.getByLabel('Ta question').fill('Comment marche une LED ?')
  await panel.getByRole('button', { name: 'Envoyer' }).click()
  const log = panel.getByRole('log')
  await expect(log.getByText('Comment marche une LED ?')).toBeVisible()
  await expect(log.getByText('simulée')).toBeVisible({ timeout: 15_000 })

  // The parent reads the conversation, then closes the assistant.
  await parent.reload()
  await expect(card.getByText(/Accord de Test Pupil : le/)).toBeVisible()
  await card
    .getByRole('button', { name: /^Lire la séance/ })
    .first()
    .click()
  const reader = parent.getByRole('dialog', { name: /^Séance du/ })
  await expect(reader.getByText('Comment marche une LED ?')).toBeVisible()
  await reader.getByRole('button', { name: 'Fermer' }).click()
  await card.getByRole('button', { name: 'Fermer l’assistant' }).click()
  await expect(
    card.getByRole('button', { name: 'Ouvrir l’assistant' }),
  ).toBeVisible()

  // The child sees the assistant closed to it.
  await child.reload()
  await child.getByRole('button', { name: 'Demander à l’assistant' }).click()
  await expect(
    child
      .getByRole('dialog', { name: 'Assistant' })
      .getByText(
        'L’assistant n’est pas ouvert pour toi. Demande à ton parent.',
      ),
  ).toBeVisible()
  await expect(
    child.getByRole('dialog', { name: 'Assistant' }).getByLabel('Ta question'),
  ).toHaveCount(0)

  await parentContext.close()
  await childContext.close()
})
