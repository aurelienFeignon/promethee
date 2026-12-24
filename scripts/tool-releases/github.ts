import { z } from 'zod'

/** Subset of the global `fetch` used here, so tests can hand in a stub. */
export type Fetch = (url: string, init: RequestInit) => Promise<Response>

/** How to reach the GitHub REST API. The token is optional for reads. */
export interface GithubAccess {
  fetch: Fetch
  token?: string
}

/** Refusal of a request by GitHub, with its HTTP status. */
export class GithubError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

// REST responses read by the release watch: only the fields it uses.
export const githubReleaseSchema = z.object({
  tag_name: z.string(),
  html_url: z.url(),
  published_at: z.iso.datetime().nullable(),
  draft: z.boolean(),
  prerelease: z.boolean(),
})
export const githubIssueSchema = z.object({
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string().nullable(),
  user: z.object({ login: z.string() }).nullable(),
  pull_request: z.object({}).optional(),
})
export const createdIssueSchema = z.object({
  number: z.number().int().positive(),
})

export type GithubRelease = z.infer<typeof githubReleaseSchema>
export type GithubIssue = z.infer<typeof githubIssueSchema>

const apiRoot = 'https://api.github.com'
const timeoutMs = 20_000
const pageSize = 100

/** Sends one REST request and returns its JSON body, still unvalidated. */
export async function githubRequest(
  access: GithubAccess,
  path: string,
  init: { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown } = {},
): Promise<unknown> {
  const method = init.method ?? 'GET'
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'promethee-tool-release-watch',
    'x-github-api-version': '2022-11-28',
  }
  if (access.token) headers.authorization = `Bearer ${access.token}`
  if (init.body !== undefined) headers['content-type'] = 'application/json'
  const response = await access.fetch(`${apiRoot}${path}`, {
    method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) {
    throw new GithubError(
      `GitHub ${method} ${path} : HTTP ${response.status}`,
      response.status,
    )
  }
  return response.json()
}

/** Reads a paginated list page by page, up to `maxPages`, and validates it. */
export async function githubPages<Entry extends z.ZodType>(
  access: GithubAccess,
  path: string,
  entry: Entry,
  maxPages = Infinity,
): Promise<z.output<Entry>[]> {
  const separator = path.includes('?') ? '&' : '?'
  const entries: z.output<Entry>[] = []
  for (let page = 1; page <= maxPages; page++) {
    const batch = z
      .array(entry)
      .parse(
        await githubRequest(
          access,
          `${path}${separator}per_page=${pageSize}&page=${page}`,
        ),
      )
    entries.push(...batch)
    if (batch.length < pageSize) break
  }
  return entries
}
