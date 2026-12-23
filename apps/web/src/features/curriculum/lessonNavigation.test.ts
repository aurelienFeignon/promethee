import { describe, expect, it } from 'vitest'
import { locateLesson } from './lessonNavigation'
import { course } from '../../test/curriculum-fixtures'

const twoModules = {
  ...course,
  modules: [
    ...course.modules,
    {
      slug: 'volumes',
      title: 'Volumes',
      locale: 'en' as const,
      lessons: [
        { slug: 'pad', title: 'Pad', locale: 'en' as const, minutes: 10 },
      ],
    },
  ],
}

describe('locateLesson', () => {
  it('gives the position in the module and the neighbours across modules', () => {
    expect(locateLesson(twoModules, 'discovery', 'constraints')).toEqual({
      moduleTitle: 'Découvrir l’atelier Sketcher',
      moduleLocale: 'fr',
      position: 2,
      count: 2,
      previous: {
        path: '/paths/freecad/modules/discovery/lessons/first-sketch',
        title: 'Première esquisse',
        locale: 'fr',
      },
      next: {
        path: '/paths/freecad/modules/volumes/lessons/pad',
        title: 'Pad',
        locale: 'en',
      },
    })
  })

  it('has no neighbour before the first or after the last lesson', () => {
    expect(locateLesson(twoModules, 'discovery', 'first-sketch')).toMatchObject(
      { position: 1, previous: null },
    )
    expect(locateLesson(twoModules, 'volumes', 'pad')).toMatchObject({
      position: 1,
      count: 1,
      next: null,
    })
  })

  it('does not place a lesson missing from the course', () => {
    expect(locateLesson(twoModules, 'volumes', 'first-sketch')).toBeNull()
  })
})
