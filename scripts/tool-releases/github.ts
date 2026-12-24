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

const apiRoot = 'https://api.github.com'
const timeoutMs = 20_000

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
