import { execFileSync } from 'node:child_process'
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

// Runs the real `compose` and `prune_images` functions of deploy.sh against
// a fake `docker` command, in a throwaway directory.
const script = readFileSync(
  new URL('../../deploy/deploy.sh', import.meta.url),
  'utf8',
)

function bashFunction(name: string) {
  const match = new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?^\\}\\n`, 'm').exec(
    script,
  )
  if (!match) throw new Error(`${name} introuvable dans deploy.sh`)
  return match[0]
}

const repository = 'ghcr.io/family/promethee'
const digest = (n: number) => `sha256:${String(n).repeat(64)}`
const release = (api: number, web: number) =>
  `RELEASE_SHA=${'a'.repeat(40)}\nAPI_DIGEST=${digest(api)}\nWEB_DIGEST=${digest(web)}\n`

const fakeDocker = `#!/usr/bin/env bash
set -eu
if [[ "$1" == compose ]]; then
  file=$5
  [[ -f "$file" ]] || exit 1
  . "$file"
  printf '%s-api@%s\\n%s-web@%s\\n' "${repository}" "$API_DIGEST" "${repository}" "$WEB_DIGEST"
elif [[ "$1" == images ]]; then
  grep -F -- "\${6}@" images.txt || true
elif [[ "$1" == image && "$2" == rm ]]; then
  if grep -qxF -- "$4" in-use.txt; then
    echo "conflict: image is being used by a running container" >&2
    exit 1
  fi
  printf '%s\\n' "$4" >> removed.txt
fi
`

let dir = ''

afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true })
  dir = ''
})

function prune(files: Record<string, string>) {
  dir = mkdtempSync(join(tmpdir(), 'promethee-prune-'))
  writeFileSync(join(dir, 'docker'), fakeDocker)
  chmodSync(join(dir, 'docker'), 0o755)
  writeFileSync(join(dir, 'in-use.txt'), '')
  writeFileSync(join(dir, 'removed.txt'), '')
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(dir, name), content)
  }
  const output = execFileSync(
    'bash',
    [
      '-c',
      `set -euo pipefail\n${bashFunction('compose')}${bashFunction('prune_images')}prune_images`,
    ],
    { cwd: dir, env: { PATH: `${dir}:/usr/bin:/bin` }, encoding: 'utf8' },
  )
  const removed = readFileSync(join(dir, 'removed.txt'), 'utf8')
    .split('\n')
    .filter(Boolean)
  return { output, removed }
}

const images = [1, 2, 3, 4]
  .flatMap((n) => [
    `${repository}-api@${digest(n)}`,
    `${repository}-web@${digest(n)}`,
  ])
  .concat(`${repository}-api@<none>`)
  .join('\n')

describe('prune_images in deploy.sh', () => {
  it('keeps the healthy release and the previous one, removes the older images', () => {
    const { output, removed } = prune({
      '.release': release(4, 4),
      '.release.previous': release(3, 3),
      'images.txt': images,
    })

    expect(removed.sort()).toEqual(
      [1, 2]
        .flatMap((n) => [
          `${repository}-api@${digest(n)}`,
          `${repository}-web@${digest(n)}`,
        ])
        .sort(),
    )
    expect(output).toContain(`Image retirée : ${repository}-api@${digest(1)}`)
  })

  it('keeps an image a container still uses and goes on', () => {
    const { removed } = prune({
      '.release': release(4, 4),
      '.release.previous': release(3, 3),
      'images.txt': images,
      'in-use.txt': `${repository}-api@${digest(1)}\n`,
    })

    expect(removed).not.toContain(`${repository}-api@${digest(1)}`)
    expect(removed).toContain(`${repository}-web@${digest(1)}`)
  })

  it('keeps only the healthy release when there is no previous one', () => {
    const { removed } = prune({
      '.release': release(4, 4),
      'images.txt': images,
    })

    expect(removed).toHaveLength(6)
    expect(removed).not.toContain(`${repository}-api@${digest(4)}`)
  })

  it('removes nothing when the release cannot be read', () => {
    expect(prune({ 'images.txt': images }).removed).toEqual([])
    expect(
      prune({
        '.release': release(4, 4),
        '.release.previous': 'broken',
        'images.txt': images,
      }).removed,
    ).toEqual([])
  })

  it('records the previous release before switching, and prunes after the health check', () => {
    const copy = script.indexOf('cp -f -- .release .release.previous')
    const move = script.indexOf('mv -f -- "$release" .release')
    const healthy = script.indexOf("printf 'Version saine")
    const call = script.indexOf('prune_images || true')

    expect(copy).toBeGreaterThan(0)
    expect(copy).toBeLessThan(move)
    expect(call).toBeGreaterThan(healthy)
  })
})
