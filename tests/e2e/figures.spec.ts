import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'
import { signIn } from './helpers'

/**
 * The figure of a lesson step, from the test course of
 * `fixtures/figure-course` (never a real course): read in the lesson and
 * in the player, enlarged, and drawn by the browser from its data URI.
 */
const lesson = '/paths/figure-test/modules/figures/lessons/read-a-plate'
const alt =
  'Plaque rectangulaire de 40 mm de long et 25 mm de large, cotes en bleu.'

/** The image was decoded and drawn: a broken SVG has no natural size. */
async function expectDrawn(image: Locator) {
  await expect(image).toBeVisible()
  expect(
    await image.evaluate((element: HTMLImageElement) => element.naturalWidth),
  ).toBeGreaterThan(0)
}

test('shows the figure of a step in the lesson and in the player', async ({
  page,
}) => {
  await signIn(page, 'viewer', 'viewer-test-password')
  await page.goto(lesson)
  const first = page.locator('#lesson-step-1')
  await expectDrawn(first.getByRole('img', { name: alt }))
  expect(
    await first.getByRole('img', { name: alt }).getAttribute('src'),
  ).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
  await expect(page.locator('#lesson-step-2').getByRole('img')).toHaveCount(0)

  await first
    .getByRole('button', { name: 'Agrandir le schéma · Observer le schéma' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Observer le schéma' })
  await expectDrawn(dialog.getByRole('img', { name: alt }))
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  await page.getByRole('link', { name: 'Commencer la leçon' }).click()
  await expect(page).toHaveURL(/\/read-a-plate\/play$/)
  await expectDrawn(page.getByRole('img', { name: alt }))
  await page.getByRole('button', { name: 'Continuer' }).click()
  await expect(
    page.getByRole('heading', { level: 2, name: 'Noter les cotes' }),
  ).toBeFocused()
  await expect(page.getByRole('img', { name: alt })).toHaveCount(0)
})
