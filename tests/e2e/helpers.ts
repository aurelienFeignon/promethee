import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/** Signs `login` in from the home page, until its account menu shows. */
export async function signIn(page: Page, login: string, password: string) {
  await page.goto('/')
  await page.getByLabel('E-mail ou identifiant').fill(login)
  await page.getByLabel('Mot de passe').fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('button', { name: 'Mon compte' })).toBeVisible()
}

/**
 * Calls the API as the account signed in on `page`, from the origin of the
 * site as the browser would (the API refuses a write from elsewhere), and
 * returns the JSON of a successful answer.
 */
export async function callApi(
  page: Page,
  method: 'get' | 'post' | 'put',
  url: string,
  data?: object,
) {
  const response = await page.request[method](`/api/v1${url}`, {
    headers: { origin: new URL(page.url()).origin },
    data,
  })
  expect(response.ok(), `${method} ${url}`).toBe(true)
  const body = await response.text()
  return body ? JSON.parse(body) : null
}
