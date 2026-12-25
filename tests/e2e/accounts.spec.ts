import { expect, test } from '@playwright/test'
import type { Browser } from '@playwright/test'

async function open(browser: Browser) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('/')
  return { context, page }
}

test('signs up, approves, claims a child and opens a feature for it', async ({
  browser,
}) => {
  test.setTimeout(90_000)
  const child = await open(browser)
  const parent = await open(browser)
  const operator = await open(browser)
  try {
    // The child signs up without email and shows its code.
    let page = child.page
    await page.getByRole('button', { name: 'Créer un compte' }).click()
    await page.getByRole('button', { name: 'Enfant' }).click()
    await page.getByLabel('Identifiant').fill('e2e-kid')
    await page.getByLabel('Prénom affiché').fill('Kid E2E')
    await page.getByLabel('Mot de passe').fill('kid-e2e-password')
    await page
      .getByLabel('Année de naissance')
      .selectOption(String(new Date().getUTCFullYear() - 10))
    await page.getByLabel('Mois de naissance').selectOption('1')
    await page.getByRole('button', { name: 'Créer le compte' }).click()
    await expect(
      page.getByRole('heading', { name: 'Ton compte attend' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Afficher mon code' }).click()
    const shown = await page.getByText(/^Code : /).textContent()
    const code = shown!.replace('Code : ', '')
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)

    // The adult signs up and waits for the operator.
    page = parent.page
    await page.getByRole('button', { name: 'Créer un compte' }).click()
    await page.getByLabel('Adresse e-mail').fill('parent-e2e@example.com')
    await page.getByLabel('Prénom affiché').fill('Parent E2E')
    await page.getByLabel('Mot de passe').fill('parent-e2e-password')
    await page.getByRole('button', { name: 'Créer le compte' }).click()
    // No session, and the same answer whether the address was free or not.
    await expect(page.getByText(/^Demande enregistrée/)).toBeVisible()
    await page
      .getByLabel('E-mail ou identifiant')
      .fill('parent-e2e@example.com')
    await page.getByLabel('Mot de passe').fill('parent-e2e-password')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(
      page.getByText(/attend la validation de l’exploitant/),
    ).toBeVisible()

    // The operator approves it from its account settings.
    page = operator.page
    await page.getByLabel('E-mail ou identifiant').fill('reviewer@example.com')
    await page.getByLabel('Mot de passe').fill('admin-test-password')
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await page.getByRole('link', { name: 'Comptes à valider' }).click()
    await page
      .getByRole('button', { name: 'Valider le compte de Parent E2E' })
      .click()
    await expect(
      page.getByText('Aucun compte n’attend de validation.'),
    ).toBeVisible()

    // Approved, the adult claims the child with its code.
    page = parent.page
    await page.reload()
    await expect(page.getByText('Bonjour Parent E2E !')).toBeVisible()
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await page.getByRole('link', { name: 'Famille et droits' }).click()
    await page.getByLabel('Code d’invitation').fill(code.toLowerCase())
    await page.getByRole('button', { name: 'Rattacher' }).click()
    await expect(
      page.getByText('Kid E2E est rattaché à ton compte.'),
    ).toBeVisible()

    // Claimed, the child enters the workshop with nothing open.
    page = child.page
    await page.reload()
    await expect(page.getByText('Bonjour Kid E2E !')).toBeVisible()
    await page.goto('/paths')
    await expect(page.getByText(/^Demande à ton parent/).first()).toBeVisible()

    // Opening a feature asks the parent's password again.
    page = parent.page
    const card = page.getByRole('region', { name: 'Kid E2E' })
    await card.getByRole('switch', { name: 'Parcours et leçons' }).click()
    const dialog = page.getByRole('dialog', {
      name: 'Confirme ton mot de passe',
    })
    await dialog.getByLabel('Mot de passe').fill('parent-e2e-password')
    await dialog.getByRole('button', { name: 'Confirmer' }).click()
    await expect(
      card.getByRole('switch', { name: 'Parcours et leçons' }),
    ).toBeChecked()
    await expect(
      card.getByText('Lire les leçons ouvert par Parent E2E'),
    ).toBeVisible()

    // The child reads the paths and sees the same journal.
    page = child.page
    await page.reload()
    await expect(page.getByText(/^Demande à ton parent/)).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Conception 3D — FreeCAD' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Mon compte' }).click()
    await page.getByRole('link', { name: 'Ce que voient tes parents' }).click()
    await expect(page.getByText('Tes parents : Parent E2E')).toBeVisible()
    await expect(
      page.getByText('Lire les leçons ouvert par Parent E2E'),
    ).toBeVisible()
  } finally {
    await Promise.all(
      [child, parent, operator].map(({ context }) => context.close()),
    )
  }
})
