import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

async function signIn(page: Page) {
  await page.goto('/')
  await page.getByLabel('Adresse e-mail').fill('tester@example.com')
  await page.getByLabel('Mot de passe').fill('test-only-password')
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
}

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

async function addMaterial(page: Page, name: string, quantity: string) {
  const materials = page.getByRole('region', { name: 'Matériel' })
  const picker = materials.getByRole('combobox', {
    name: 'Article de l’inventaire',
  })
  await picker.fill(name)
  await page.getByRole('option', { name: new RegExp(`^${name} · `) }).click()
  await materials.getByLabel('Quantité prévue').fill(quantity)
  await materials.getByRole('button', { name: 'Ajouter au projet' }).click()
  await expect(
    materials.getByText(`${name} ajouté au matériel du projet.`),
  ).toBeVisible()
}

test('plans the materials of a project, then uses them from the stock', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await signIn(page)
  await page.goto('/workshop/inventory')
  await createItem(page, {
    name: 'Servo BOM e2e',
    category: 'ELECTRONICS',
    unit: 'PIECE',
    quantity: '3',
    threshold: '1',
  })
  await createItem(page, {
    name: 'PLA BOM e2e',
    category: 'FILAMENT',
    unit: 'GRAM',
    quantity: '500',
    threshold: '100',
  })

  await page.goto('/projects')
  await page.getByLabel('Nom du projet').fill('Robot BOM e2e')
  await page.getByRole('button', { name: 'Créer le projet' }).click()
  await expect(
    page.getByRole('heading', { name: 'Robot BOM e2e', level: 1 }),
  ).toBeVisible()
  const materials = page.getByRole('region', { name: 'Matériel' })
  await expect(
    materials.getByText('Aucun matériel prévu pour ce projet.'),
  ).toBeVisible()

  await addMaterial(page, 'Servo BOM e2e', '5')
  await addMaterial(page, 'PLA BOM e2e', '120')
  // The shortage is written, line by line and in total.
  await expect(
    materials.getByText(
      '2 articles prévus · 1 article manque : Servo BOM e2e (il manque 2 pièces).',
    ),
  ).toBeVisible()
  const servo = materials
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'Servo BOM e2e' }) })
  await expect(servo.getByText('Manque 2 pièces')).toBeVisible()

  await materials
    .getByRole('button', { name: 'Consommer pour ce projet' })
    .click()
  const dialog = page.getByRole('dialog', {
    name: 'Consommer le matériel de Robot BOM e2e',
  })
  await expect(
    dialog.getByRole('checkbox', { name: /Servo BOM e2e/ }),
  ).toBeDisabled()
  await expect(
    dialog.getByRole('checkbox', { name: /PLA BOM e2e/ }),
  ).toBeChecked()
  await expect(dialog.getByText('Stock : 500 g → 380 g')).toBeVisible()
  await dialog
    .getByRole('button', { name: 'Confirmer la consommation' })
    .click()
  await expect(
    materials.getByText(
      'Stock de 1 article mis à jour. L’historique de l’inventaire indique le projet.',
    ),
  ).toBeVisible()
  await expect(
    materials.getByRole('heading', { name: 'Matériel', level: 2 }),
  ).toBeFocused()
  const pla = materials
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: 'PLA BOM e2e' }) })
  await expect(pla.getByText('En stock : 380 g')).toBeVisible()

  // The inventory shows the new stock and the project in the journal.
  await pla
    .getByRole('link', { name: 'Voir PLA BOM e2e dans l’inventaire' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Inventaire de l’atelier', level: 1 }),
  ).toBeVisible()
  const card = page.getByRole('region', { name: 'PLA BOM e2e', exact: true })
  await expect(card.getByText('En stock : 380 g')).toBeVisible()
  await card.getByRole('button', { name: 'Historique de PLA BOM e2e' }).click()
  const history = page
    .getByRole('dialog', { name: 'Historique de PLA BOM e2e' })
    .getByRole('listitem')
  await expect(history).toHaveCount(2)
  await expect(history.first()).toContainText('−120 g · Utilisation')
  await expect(history.first()).toContainText('Projet : Robot BOM e2e')
  await expect(history.first()).toContainText('Par Test Learner')
  await page.keyboard.press('Escape')

  // An item listed by a project cannot be deleted.
  await card.getByRole('button', { name: 'Supprimer PLA BOM e2e' }).click()
  const removal = page.getByRole('dialog', { name: 'Supprimer PLA BOM e2e ?' })
  await removal.getByRole('button', { name: 'Supprimer l’article' }).click()
  await expect(
    removal.getByText(/Cet article figure dans le matériel de 1 projet/),
  ).toBeVisible()
})
