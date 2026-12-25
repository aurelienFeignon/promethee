import { describe, expect, it } from 'vitest'
import {
  audienceIncludes,
  courseSourceSchema,
  courseSummarySchema,
  profileSchema,
  featureEnabled,
  featureRequirements,
  formatInvitationCode,
  normalizeInvitationCode,
  workshopFeatures,
} from './index'

const source = {
  slug: 'freecad',
  translations: { fr: { title: 'FreeCAD', summary: 'Résumé' } },
  modules: [
    {
      slug: 'basics',
      translations: { fr: { title: 'Bases' } },
      lessons: [
        {
          slug: 'first',
          minutes: 10,
          translations: {
            fr: {
              title: 'Leçon',
              summary: 'Résumé',
              steps: [{ title: 'Étape', instruction: 'Faire.' }],
            },
          },
        },
      ],
    },
  ],
}

describe('course source audience', () => {
  it.each([
    ['no audience', undefined],
    ['an open range', { minAge: 10 }],
    ['a closed range', { minAge: 9, maxAge: 12 }],
    ['a single age', { minAge: 3, maxAge: 3 }],
    ['the widest range', { minAge: 3, maxAge: 18 }],
  ])('accepts %s', (_name, audience) => {
    const parsed = courseSourceSchema.parse({ ...source, audience })
    expect(parsed.audience).toEqual(audience)
  })

  it.each([
    ['an age under 3', { minAge: 2 }],
    ['an age over 18', { minAge: 9, maxAge: 19 }],
    ['a decimal age', { minAge: 9.5 }],
    ['an inverted range', { minAge: 12, maxAge: 9 }],
    ['a missing minimum', { maxAge: 12 }],
    ['an unknown key', { minAge: 9, level: 'easy' }],
    ['a null maximum', { minAge: 9, maxAge: null }],
  ])('rejects %s', (_name, audience) => {
    expect(courseSourceSchema.safeParse({ ...source, audience }).success).toBe(
      false,
    )
  })

  it('keeps the digest input of a source without audience unchanged', () => {
    expect(JSON.stringify(courseSourceSchema.parse(source))).toBe(
      JSON.stringify(source),
    )
  })
})

describe('published audience', () => {
  const summary = { slug: 'freecad', title: 'T', summary: 'S', locale: 'fr' }

  it('requires an audience field that may be null', () => {
    expect(courseSummarySchema.safeParse(summary).success).toBe(false)
    expect(
      courseSummarySchema.parse({ ...summary, audience: null }).audience,
    ).toBeNull()
    expect(
      courseSummarySchema.parse({
        ...summary,
        audience: { minAge: 10, maxAge: null },
      }).audience,
    ).toEqual({ minAge: 10, maxAge: null })
  })

  it.each([
    [{ minAge: 9, maxAge: 12 }, 9, true],
    [{ minAge: 9, maxAge: 12 }, 12, true],
    [{ minAge: 9, maxAge: 12 }, 8, false],
    [{ minAge: 9, maxAge: 12 }, 13, false],
    [{ minAge: 10, maxAge: null }, 17, true],
    [{ minAge: 10, maxAge: null }, null, false],
    [null, 10, false],
  ])('checks whether %j includes age %s', (audience, age, expected) => {
    expect(audienceIncludes(audience, age)).toBe(expected)
  })
})

describe('profile age', () => {
  const profile = {
    id: '9f7d4f08-2d43-4b61-9c39-2f1ab8a0f001',
    username: 'louve',
    displayName: 'Louve',
    role: 'CHILD',
    status: 'ACTIVE',
    operator: false,
    privileges: ['courses.read'],
  }

  it('carries a whole age or null, never the birth month', () => {
    expect(profileSchema.parse({ ...profile, age: 11 }).age).toBe(11)
    expect(profileSchema.parse({ ...profile, age: null }).age).toBeNull()
    expect(profileSchema.safeParse(profile).success).toBe(false)
    expect(profileSchema.safeParse({ ...profile, age: 10.5 }).success).toBe(
      false,
    )
    expect(
      profileSchema.parse({ ...profile, age: 11, birthYear: 2015 }),
    ).not.toHaveProperty('birthYear')
  })
})

describe('privilege features', () => {
  it('groups the codes into switches with their requirements', () => {
    const [courses, , inventory, materials] = workshopFeatures
    expect(featureEnabled(courses, new Set(['courses.read']))).toBe(false)
    expect(
      featureEnabled(courses, new Set(['courses.read', 'progress.write'])),
    ).toBe(true)
    expect(featureRequirements(courses)).toEqual([])
    expect(featureRequirements(inventory)).toEqual([])
    expect(featureRequirements(materials)).toEqual([
      'projects.read',
      'inventory.read',
    ])
  })

  it('reads an invitation code typed in any form', () => {
    expect(normalizeInvitationCode(' abcd-efgh ')).toBe('ABCDEFGH')
    expect(normalizeInvitationCode('ABCD EFG')).toBeNull()
    expect(normalizeInvitationCode('ABCD-EFG0')).toBeNull()
    expect(formatInvitationCode('ABCDEFGH')).toBe('ABCD-EFGH')
  })
})
