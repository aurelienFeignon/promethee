import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

async function signIn(browser: Browser, email: string, password: string) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.goto('/')
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
  return { context, page }
}

const card = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true })

async function createItem(
  page: Page,
  { name, category, unit, quantity, threshold }: Record<string, string>,
) {
  await page.getByRole('button', { name: 'Nouvel article' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nouvel article' })
  await dialog.getByLabel('Nom de l’article').fill(name)
  await dialog.getByLabel('Catégorie').selectOption(category)
  await dialog.getByLabel('Unité').selectOption(unit)
  await dialog.getByLabel('Quantité en stock').fill(quantity)
  await dialog.getByLabel('Seuil de stock bas').fill(threshold)
  await dialog.getByRole('button', { name: 'Ajouter l’article' }).click()
  await expect(
    page.getByText(`${name} ajouté à l’inventaire.`, { exact: true }),
  ).toBeVisible()
}

test('shares the workshop stock and resolves a concurrent adjustment', async ({
  browser,
}) => {
  test.setTimeout(60_000)
  const learner = await signIn(
    browser,
    'tester@example.com',
    'test-only-password',
  )
  const admin = await signIn(
    browser,
    'reviewer@example.com',
    'admin-test-password',
  )
  try {
    const { page } = learner
    await page.getByRole('link', { name: 'Projets', exact: true }).click()
    await page.getByRole('link', { name: 'Inventaire de l’atelier' }).click()
    await expect(
      page.getByRole('heading', { name: 'Inventaire de l’atelier', level: 1 }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/workshop\/inventory$/)
    // The inventory stays under the Projects destination.
    await expect(
      page
        .getByRole('complementary')
        .getByRole('link', { name: 'Projets', exact: true }),
    ).toHaveAttribute('aria-current', 'page')

    await createItem(page, {
      name: 'Vis M3 e2e',
      category: 'HARDWARE',
      unit: 'PIECE',
      quantity: '10',
      threshold: '5',
    })
    await createItem(page, {
      name: 'PETG e2e',
      category: 'FILAMENT',
      unit: 'GRAM',
      quantity: '750',
      threshold: '100',
    })
    const screws = card(page, 'Vis M3 e2e')
    await expect(screws.getByText('En stock : 10 pièces')).toBeVisible()
    await expect(screws.getByText('Visserie et quincaillerie')).toBeVisible()
    await expect(screws.getByText('Stock bas')).toHaveCount(0)

    // The learner opens the adjustment while the admin removes three screws.
    await screws
      .getByRole('button', { name: 'Ajuster le stock de Vis M3 e2e' })
      .click()
    const dialog = page.getByRole('dialog', {
      name: 'Ajuster le stock de Vis M3 e2e',
    })
    await dialog.getByRole('button', { name: '− Retirer' }).click()
    await dialog
      .getByRole('textbox', { name: 'Quantité', exact: true })
      .fill('6')
    await expect(dialog.getByText('Nouvelle quantité : 4 pièces')).toBeVisible()

    await admin.page.goto('/workshop/inventory')
    const adminScrews = card(admin.page, 'Vis M3 e2e')
    await adminScrews
      .getByRole('button', { name: 'Ajuster le stock de Vis M3 e2e' })
      .click()
    const adminDialog = admin.page.getByRole('dialog')
    await adminDialog.getByRole('button', { name: '− Retirer' }).click()
    await adminDialog
      .getByRole('textbox', { name: 'Quantité', exact: true })
      .fill('3')
    await adminDialog
      .getByRole('button', { name: 'Valider l’ajustement' })
      .click()
    await expect(
      admin.page.getByText('Stock de Vis M3 e2e mis à jour : 7 pièces.'),
    ).toBeVisible()

    // The stale adjustment is refused and shows the newer stock.
    await dialog.getByRole('button', { name: 'Valider l’ajustement' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(
      /il est maintenant de 7 pièces/,
    )
    await expect(dialog.getByText('Nouvelle quantité : 1 pièce')).toBeVisible()
    await dialog.getByRole('button', { name: 'Valider l’ajustement' }).click()
    await expect(
      page.getByText('Stock de Vis M3 e2e mis à jour : 1 pièce.'),
    ).toBeVisible()
    await expect(screws.getByText('Stock bas')).toBeVisible()
    await expect(screws.getByText('En stock : 1 pièce')).toBeVisible()

    // Low stock only: the spool of filament leaves the list.
    await page.getByLabel('Stock bas seulement').check()
    await expect(card(page, 'PETG e2e')).toHaveCount(0)
    await expect(screws).toBeVisible()

    await screws
      .getByRole('button', { name: 'Historique de Vis M3 e2e' })
      .click()
    const history = page
      .getByRole('dialog', { name: 'Historique de Vis M3 e2e' })
      .getByRole('listitem')
    await expect(history).toHaveCount(3)
    await expect(history.first()).toContainText('−6 pièces · Utilisation')
    await expect(history.first()).toContainText('Par Test Learner')
    await expect(history.nth(1)).toContainText('Par Test Admin')
    await expect(history.last()).toContainText(
      '+10 pièces · Correction après comptage',
    )
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(
      screws.getByRole('button', { name: 'Historique de Vis M3 e2e' }),
    ).toBeFocused()
  } finally {
    await learner.context.close()
    await admin.context.close()
  }
})

test('shows the stock changes of another account without reloading', async ({
  browser,
}) => {
  test.setTimeout(60_000)
  // The inventory is shared by the specs running in parallel: a unique name.
  const name = `Écrous direct ${Date.now().toString(36)}`
  const learner = await signIn(
    browser,
    'tester@example.com',
    'test-only-password',
  )
  const admin = await signIn(
    browser,
    'reviewer@example.com',
    'admin-test-password',
  )
  try {
    const { page } = learner
    await page.goto('/workshop/inventory')
    await page.getByLabel('Rechercher par nom').fill(name)
    await expect(page.getByText('Aucun article ne correspond')).toBeVisible()

    await admin.page.goto('/workshop/inventory')
    await createItem(admin.page, {
      name,
      category: 'HARDWARE',
      unit: 'PIECE',
      quantity: '10',
      threshold: '2',
    })
    // The new item joins the open search of the other account.
    const nuts = card(page, name)
    await expect(nuts.getByText('En stock : 10 pièces')).toBeVisible()

    await card(admin.page, name)
      .getByRole('button', { name: `Ajuster le stock de ${name}` })
      .click()
    const dialog = admin.page.getByRole('dialog')
    await dialog.getByRole('button', { name: '+ Ajouter' }).click()
    await dialog
      .getByRole('textbox', { name: 'Quantité', exact: true })
      .fill('5')
    await dialog.getByRole('button', { name: 'Valider l’ajustement' }).click()
    await expect(
      admin.page.getByText(`Stock de ${name} mis à jour : 15 pièces.`),
    ).toBeVisible()

    await expect(nuts.getByText('En stock : 15 pièces')).toBeVisible()
  } finally {
    await learner.context.close()
    await admin.context.close()
  }
})
