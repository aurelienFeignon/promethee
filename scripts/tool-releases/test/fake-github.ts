import { vi } from 'vitest'
import type { Tool } from '@promethee/contracts'

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status })

/**
 * Stub of `fetch` answering `"METHOD /path"` routes of the GitHub API; any
 * other request fails the test. No request leaves the process.
 */
export function fakeGithub(
  routes: Record<string, (body: unknown) => Response | Promise<Response>>,
) {
  return vi.fn(async (url: string, init: RequestInit) => {
    const key = `${init.method} ${url.replace('https://api.github.com', '')}`
    const route = routes[key]
    if (!route) throw new Error(`Unexpected request ${key}`)
    return route(init.body ? JSON.parse(init.body as string) : undefined)
  })
}

export const release = (
  tag: string,
  flags: { prerelease?: boolean; draft?: boolean } = {},
) => ({
  tag_name: tag,
  html_url: `https://github.com/FreeCAD/FreeCAD/releases/tag/${tag}`,
  published_at: '2026-12-03T15:07:52Z',
  draft: flags.draft ?? false,
  prerelease: flags.prerelease ?? false,
})

export const tool = (overrides: Partial<Tool> = {}): Tool => ({
  id: 'freecad',
  name: 'FreeCAD',
  source: { type: 'github', repository: 'FreeCAD/FreeCAD' },
  validatedVersion: '1.0.2',
  validatedOn: '2026-06-01',
  courses: ['freecad', 'custom-object'],
  ...overrides,
})
