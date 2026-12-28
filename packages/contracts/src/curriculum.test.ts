import { describe, expect, it } from 'vitest'
import {
  audienceIncludes,
  courseFigureFiles,
  courseSourceSchema,
  englishFigureFile,
  lessonSchema,
  stepsSchema,
  courseSummarySchema,
  profileSchema,
  accountPages,
  featureChanges,
  featureEnabled,
  featureOf,
  featureRequirements,
  featureState,
  formatInvitationCode,
  isAssistantCode,
  isPrivilegeCode,
  signInIdentifier,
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

  it('tells what a switch shows and allows', () => {
    const [courses, , inventory, materials] = workshopFeatures
    const held = new Set(['inventory.read'])
    expect(featureOf('inventory.read')?.id).toBe('inventory')
    expect(featureOf('inventory.write')).toBeUndefined()
    expect(featureState(materials, held, new Map())).toEqual({
      enabled: false,
      missingFeatures: ['projects'],
      canEnable: false,
      extras: [{ code: 'materials.consume', held: false, canEnable: false }],
    })
    // Blocked by the other guardian: closed to this one.
    const blocks = new Map([['courses.read', { mine: false }]])
    expect(featureState(courses, held, blocks).canEnable).toBe(false)
    expect(
      featureState(
        inventory,
        held,
        new Map([['inventory.write', { mine: true }]]),
      ),
    ).toMatchObject({
      enabled: true,
      canEnable: true,
      extras: [{ code: 'inventory.write', held: false, canEnable: true }],
    })
    expect(
      featureState(
        inventory,
        held,
        new Map([['inventory.write', { mine: false }]]),
      ).extras[0]!.canEnable,
    ).toBe(false)
  })

  it('turns a switch into grants or revocations of the codes', () => {
    const held = new Set(['courses.read'])
    expect(
      featureChanges(['courses.read', 'progress.write'], true, held),
    ).toEqual({ grant: [{ code: 'progress.write', mode: 'AUTONOMOUS' }] })
    expect(
      featureChanges(['courses.read', 'progress.write'], false, held),
    ).toEqual({ revoke: ['courses.read'] })
  })

  it('recognizes the codes, the identifiers and the account pages', () => {
    expect(isPrivilegeCode('courses.read')).toBe(true)
    expect(isPrivilegeCode('admin')).toBe(false)
    expect(isAssistantCode('ai.chat')).toBe(true)
    expect(isAssistantCode('courses.read')).toBe(false)
    expect(signInIdentifier('papa@example.com')).toEqual({
      email: 'papa@example.com',
    })
    expect(signInIdentifier('louve')).toEqual({ username: 'louve' })
    expect(accountPages({ role: 'CHILD', operator: false })).toEqual([
      'transparency',
    ])
    expect(accountPages({ role: 'PARENT', operator: false })).toEqual([
      'family',
    ])
    expect(accountPages({ role: 'PARENT', operator: true })).toEqual([
      'family',
      'approvals',
    ])
  })

  it('reads an invitation code typed in any form', () => {
    expect(normalizeInvitationCode(' abcd-efgh ')).toBe('ABCDEFGH')
    expect(normalizeInvitationCode('ABCD EFG')).toBeNull()
    expect(normalizeInvitationCode('ABCD-EFG0')).toBeNull()
    expect(formatInvitationCode('ABCDEFGH')).toBe('ABCD-EFGH')
  })
})

describe('step figures', () => {
  const alt = {
    fr: 'Plan de la pièce, vu de dessus.',
    en: 'Plan of the part, seen from above.',
  }
  /** The source, its step showing `fr` in French and `en` in English. */
  function illustrated(fr?: object, en?: object | null) {
    const lesson = source.modules[0]!.lessons[0]!
    const step = lesson.translations.fr.steps[0]!
    const text = { ...lesson.translations.fr, title: 'Lesson' }
    return {
      ...source,
      modules: [
        {
          ...source.modules[0]!,
          lessons: [
            {
              ...lesson,
              translations: {
                fr: {
                  ...lesson.translations.fr,
                  steps: [{ ...step, figure: fr }],
                },
                ...(en !== null && {
                  en: { ...text, steps: [{ ...step, figure: en }] },
                }),
              },
            },
          ],
        },
      ],
    }
  }
  const figure = (file: string, text = alt.fr) => ({ file, alt: text })

  it.each([
    ['no figure', undefined, undefined],
    [
      'the same file',
      figure('figures/plan.svg'),
      figure('figures/plan.svg', alt.en),
    ],
    [
      'the English variant',
      figure('figures/plan-2.svg'),
      figure('figures/plan-2-en.svg', alt.en),
    ],
    ['a French lesson only', figure('figures/plan.svg'), null],
  ])('accepts %s', (_name, fr, en) => {
    const parsed = courseSourceSchema.parse(illustrated(fr, en))
    const files = [fr, en].flatMap((entry) => (entry ? [entry.file] : []))
    expect(courseFigureFiles(parsed)).toEqual([...new Set(files)])
  })

  it.each([
    ['an English figure missing', figure('figures/plan.svg'), undefined],
    ['an English figure only', undefined, figure('figures/plan.svg', alt.en)],
    [
      'another English file',
      figure('figures/plan.svg'),
      figure('figures/wiring.svg', alt.en),
    ],
  ])('refuses %s', (_name, fr, en) => {
    expect(courseSourceSchema.safeParse(illustrated(fr, en)).success).toBe(
      false,
    )
  })

  it.each([
    ['a file outside figures/', 'plan.svg'],
    ['a parent folder', 'figures/../course.json'],
    ['a leading slash', '/figures/plan.svg'],
    ['a sub-folder', 'figures/a/plan.svg'],
    ['another extension', 'figures/plan.png'],
    ['capitals', 'figures/Plan.svg'],
  ])('refuses %s', (_name, file) => {
    expect(
      courseSourceSchema.safeParse(illustrated(figure(file))).success,
    ).toBe(false)
  })

  it.each([
    ['a short alternative', 'Un plan.'],
    ['a long alternative', 'x'.repeat(301)],
  ])('refuses %s', (_name, text) => {
    expect(
      courseSourceSchema.safeParse(
        illustrated(figure('figures/plan.svg', text)),
      ).success,
    ).toBe(false)
  })

  it('names each file once, in reading order', () => {
    expect(englishFigureFile('figures/plan.svg')).toBe('figures/plan-en.svg')
    const parsed = courseSourceSchema.parse(
      illustrated(
        figure('figures/plan.svg'),
        figure('figures/plan-en.svg', alt.en),
      ),
    )
    expect(courseFigureFiles(parsed)).toEqual([
      'figures/plan.svg',
      'figures/plan-en.svg',
    ])
  })

  it('reads a step with a figure, without one, or with null', () => {
    const lesson = {
      slug: 'first',
      title: 'Leçon',
      locale: 'fr',
      minutes: 10,
      courseSlug: 'freecad',
      moduleSlug: 'basics',
      summary: 'Résumé',
      steps: [
        // As the API sent it before the figures: no key at all.
        { title: 'A', instruction: 'Faire.' },
        {
          title: 'B',
          instruction: 'Faire.',
          figure: { svg: '<svg/>', alt: alt.fr },
        },
        { title: 'C', instruction: 'Faire.', figure: null },
      ],
    }
    expect(lessonSchema.parse(lesson)).toStrictEqual(lesson)
  })

  it('drops a step field it does not know, for the fields to come', () => {
    const step = { title: 'A', instruction: 'Faire.' }
    expect(stepsSchema.parse([{ ...step, video: 'later.mp4' }])).toStrictEqual([
      step,
    ])
  })
})
