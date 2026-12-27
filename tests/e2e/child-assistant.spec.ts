import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { assistantNoticeVersion } from '../../packages/contracts/src/assistant-notice'
import { callApi, signIn } from './helpers'

/**
 * The child's assistant (ADR 0006, T5): a parent opens it to its child
 * with its own key, the child agrees, its adult types the parent code,
 * and the echo model answers (`PROMETHEE_TEST_AGENT_MODEL=echo`): no call
 * leaves the machine. Revoked, the assistant is closed to the child. Each
 * scenario has a parent and a child of its own (`start-api.mjs`): the
 * opening through the screens for `guardian` and `pupil`, then, from a
 * grant made through the API, the session read by `reader` and the
 * assistant closed by `closer` once `asker` agreed and started a session.
 */
const fakeKey = 'sk-ant-FAKE-e2e-child-assistant-000000'
const label = 'Clé de la famille'
const parentCode = '24681357'

/** A page of its own for each account, closed with the test. */
async function pageFor(browser: Browser) {
  const context = await browser.newContext()
  return { context, page: await context.newPage() }
}

/** Confirms the password when the dialog asks for it. */
async function reconfirm(page: Page, password: string) {
  const dialog = page.getByRole('dialog', { name: 'Confirme ton mot de passe' })
  await dialog.getByLabel('Mot de passe').fill(password)
  await dialog.getByRole('button', { name: 'Confirmer' }).click()
  await expect(dialog).toHaveCount(0)
}

/**
 * Through the API, for the parent signed in on `page`: its key, its parent
 * code, and the assistant opened to `childName` in the default mode
 * « Avec un adulte », as the screens of the first scenario do. Returns the
 * card of the child in « Famille et droits ».
 */
async function openAssistant(page: Page, password: string, childName: string) {
  await callApi(page, 'post', '/auth/reconfirm', { password })
  const credential = await callApi(page, 'post', '/provider-credentials', {
    provider: 'ANTHROPIC',
    label,
    apiKey: fakeKey,
  })
  await callApi(page, 'put', '/me/parent-code', { code: parentCode })
  const children: { id: string; displayName: string }[] = await callApi(
    page,
    'get',
    '/children',
  )
  const child = children.find((child) => child.displayName === childName)
  expect(child, childName).toBeDefined()
  await callApi(page, 'put', `/children/${child!.id}/assistant`, {
    credentialId: credential.id,
    mode: 'WITH_ADULT',
    tier: 1,
    plan: null,
    noticeVersion: assistantNoticeVersion,
    consent: true,
  })
  await page.getByRole('button', { name: 'Mon compte' }).click()
  await page.getByRole('link', { name: 'Famille et droits' }).click()
  return page.getByRole('region', { name: childName })
}

/**
 * The child signed in on `page` agrees, its adult types the code, and the
 * session starts under the banner. Returns the panel of the assistant.
 */
async function startSession(page: Page) {
  await page.getByRole('button', { name: 'Demander à l’assistant' }).click()
  const panel = page.getByRole('dialog', { name: 'Assistant' })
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
  return panel
}

test('a parent opens the assistant to its child', async ({ page }) => {
  const password = 'guardian-test-password'
  // The parent adds its key, chooses its parent code and opens the
  // assistant to its child, in the default mode « Avec un adulte ».
  await signIn(page, 'guardian@example.com', password)
  await page.getByRole('link', { name: 'Assistant : ajouter une clé' }).click()
  await page.getByLabel('Nom de la clé').fill(label)
  await page.getByLabel('Clé d’API').fill(fakeKey)
  await page.getByRole('button', { name: 'Vérifier et enregistrer' }).click()
  await reconfirm(page, password)
  await expect(
    page.getByText(`Clé « ${label} » vérifiée et enregistrée.`),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Mon compte' }).click()
  await page.getByRole('link', { name: 'Famille et droits' }).click()
  await page.getByLabel('Nouveau code parent').fill(parentCode)
  await page.getByLabel('Confirme le code').fill(parentCode)
  await page.getByRole('button', { name: 'Enregistrer le code' }).click()
  await expect(page.getByText('Code parent enregistré.')).toBeVisible()

  const card = page.getByRole('region', { name: 'Test Pupil' })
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
})

test('a child talks with the assistant, its parent reads the session', async ({
  browser,
}) => {
  // Near half the default limit on a loaded machine (16-20 s seen).
  test.setTimeout(60_000)
  const parent = await pageFor(browser)
  const child = await pageFor(browser)
  try {
    await signIn(parent.page, 'reader@example.com', 'reader-test-password')
    const card = await openAssistant(
      parent.page,
      'reader-test-password',
      'Test Chatter',
    )
    await expect(
      card.getByText(/Accord de Test Chatter : en attente/),
    ).toBeVisible()

    // The child agrees, its adult types the code, and the echo model
    // answers under the banner.
    await signIn(child.page, 'chatter', 'chatter-test-password')
    const panel = await startSession(child.page)
    // Neither key nor model for a child.
    await expect(panel.getByLabel('Modèle')).toHaveCount(0)
    await panel.getByLabel('Ta question').fill('Comment marche une LED ?')
    await panel.getByRole('button', { name: 'Envoyer' }).click()
    const log = panel.getByRole('log')
    await expect(log.getByText('Comment marche une LED ?')).toBeVisible()
    await expect(log.getByText('simulée')).toBeVisible({ timeout: 15_000 })

    // The parent reads the conversation.
    await parent.page.reload()
    await expect(card.getByText(/Accord de Test Chatter : le/)).toBeVisible()
    await card
      .getByRole('button', { name: /^Lire la séance/ })
      .first()
      .click()
    const reader = parent.page.getByRole('dialog', { name: /^Séance du/ })
    await expect(reader.getByText('Comment marche une LED ?')).toBeVisible()
    await reader.getByRole('button', { name: 'Fermer' }).click()
  } finally {
    await parent.context.close()
    await child.context.close()
  }
})

test('a parent closes the assistant: the child sees it closed', async ({
  browser,
}) => {
  // Near half the default limit on a loaded machine (16-20 s seen).
  test.setTimeout(60_000)
  const parent = await pageFor(browser)
  const child = await pageFor(browser)
  try {
    await signIn(parent.page, 'closer@example.com', 'closer-test-password')
    const card = await openAssistant(
      parent.page,
      'closer-test-password',
      'Test Asker',
    )
    // The child agrees and starts a session: the access is in use.
    await signIn(child.page, 'asker', 'asker-test-password')
    await startSession(child.page)

    await parent.page.reload()
    await expect(card.getByText(/Accord de Test Asker : le/)).toBeVisible()
    await card.getByRole('button', { name: 'Fermer l’assistant' }).click()
    await expect(
      card.getByRole('button', { name: 'Ouvrir l’assistant' }),
    ).toBeVisible()

    // The child sees the assistant closed to it.
    await child.page.reload()
    await child.page
      .getByRole('button', { name: 'Demander à l’assistant' })
      .click()
    await expect(
      child.page
        .getByRole('dialog', { name: 'Assistant' })
        .getByText(
          'L’assistant n’est pas ouvert pour toi. Demande à ton adulte.',
        ),
    ).toBeVisible()
    await expect(
      child.page
        .getByRole('dialog', { name: 'Assistant' })
        .getByLabel('Ta question'),
    ).toHaveCount(0)
  } finally {
    await parent.context.close()
    await child.context.close()
  }
})
