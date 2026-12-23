import type { ProjectArtifact, ProjectTask } from '@promethee/api-client'

/** Deterministic UUID v4 whose last digits identify the fixture. */
export function uuid(suffix: number) {
  return `3b1f6c2e-8d4a-4f0b-9a1c-${String(suffix).padStart(12, '0')}`
}

export function artifact(
  suffix: number,
  overrides: Partial<{
    filename: string
    size: number
    triangles: number
    uploadedBy: string
  }> = {},
) {
  return {
    id: uuid(suffix),
    filename: `piece-${suffix}.stl`,
    size: 2048,
    triangles: 12,
    createdAt: '2026-11-02T10:00:00.000Z',
    uploadedBy: 'Louve',
    ...overrides,
  }
}

export function projectArtifact(
  suffix: number,
  overrides: Partial<ProjectArtifact> = {},
): ProjectArtifact {
  return {
    ...artifact(suffix),
    attachedAt: '2026-11-03T10:00:00.000Z',
    attachedBy: 'Papa',
    ...overrides,
  }
}

export function project(
  suffix: number,
  overrides: Partial<{ title: string; description: string }> = {},
) {
  return {
    id: uuid(suffix),
    title: `Projet ${suffix}`,
    description: '',
    createdAt: '2026-11-01T10:00:00.000Z',
    createdBy: 'Papa',
    ...overrides,
  }
}

export function task(
  suffix: number,
  overrides: Partial<ProjectTask> = {},
): ProjectTask {
  return {
    id: uuid(suffix),
    title: `Tâche ${suffix}`,
    status: 'TODO',
    assigneeId: null,
    version: 1,
    ...overrides,
  }
}

export function apiError(code: string, params?: Record<string, number>) {
  return { error: { code, ...(params ? { params } : {}) } }
}

/** A promise whose resolution the test controls. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}
