import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * An obviously fake key. The API of the end-to-end tests checks keys with
 * its stand-in verifier (`PROMETHEE_TEST_KEY_VERIFIER=stub`): no call
 * leaves the machine.
 */
const fakeKey = 'sk-ant-FAKE-e2e-key-000000000000000000'

async function signIn(page: Page, identifier: string, password: string) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(identifier)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByRole('button', { name: 'Mon compte' }).click()
}

test('a parent adds a provider key, sees it listed without it, deletes it', async ({
  page,
}) => {
  await signIn(page, 'reviewer@example.com', 'admin-test-password')
  await page
    .getByRole('link', { name: 'Assistant : clés de fournisseur' })
    .click()
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Assistant : clés de fournisseur',
    }),
  ).toBeVisible()
  await expect(page.getByText(/workspace Anthropic réservé/)).toBeVisible()
  await page.getByLabel('Nom de la clé').fill('Atelier E2E')
  await page.getByLabel('Clé d’API').fill(fakeKey)
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click()

  // Saving a key asks for the password again.
  const dialog = page.getByRole('dialog', { name: 'Confirme ton mot de passe' })
  await dialog.getByLabel('Mot de passe').fill('admin-test-password')
  await dialog.getByRole('button', { name: 'Confirmer' }).click()
  await expect(
    page.getByText('Clé « Atelier E2E » vérifiée et enregistrée.'),
  ).toBeVisible()
  const item = page.getByRole('listitem').filter({ hasText: 'Atelier E2E' })
  await expect(item).toContainText('Anthropic')
  await expect(page.getByLabel('Clé d’API')).toHaveValue('')
  expect(await page.content()).not.toContain(fakeKey)

  // After a reload, the list still shows the label only.
  await page.reload()
  await expect(item).toBeVisible()
  expect(await page.content()).not.toContain(fakeKey)

  await page
    .getByRole('button', { name: 'Supprimer la clé Atelier E2E' })
    .click()
  await page
    .getByRole('dialog', { name: 'Supprimer la clé « Atelier E2E » ?' })
    .getByRole('button', { name: 'Supprimer' })
    .click()
  await expect(page.getByText('Clé « Atelier E2E » supprimée.')).toBeVisible()
  await expect(item).toHaveCount(0)
})

test('a child has no provider key section', async ({ page }) => {
  await signIn(page, 'tester', 'test-only-password')
  const account = page.getByRole('dialog', { name: 'Mon compte' })
  await expect(
    account.getByRole('link', { name: 'Ce que voient tes parents' }),
  ).toBeVisible()
  await expect(
    account.getByRole('link', { name: 'Assistant : clés de fournisseur' }),
  ).toHaveCount(0)
  // The address leads the child back to its home page.
  await page.goto('/account/assistant')
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole('heading', { name: 'Assistant : clés de fournisseur' }),
  ).toHaveCount(0)
})
