import { createI18n } from '@promethee/i18n'
import type { Course } from '@promethee/api-client'
import {
  audienceLabel,
  bookmarkedStep,
  doneSteps,
  locateLesson,
  tickStep,
} from './learning/presentation'
import { pop, push } from './navigation'
import { routeKey } from './routes'
import type { Route } from './navigation'
import { learning } from './test/api'

const home: Route = { name: 'home' }
const catalog: Route = { name: 'catalog' }
const course: Route = { name: 'course', courseSlug: 'freecad' }
const lesson: Route = {
  name: 'lesson',
  courseSlug: 'freecad',
  moduleSlug: 'discovery',
  lessonSlug: 'first-sketch',
}

describe('stack navigation', () => {
  it('pushes, returns to a route already open and keeps home', () => {
    const stack = push(push(push([home], catalog), course), lesson)
    expect(stack.map(routeKey)).toEqual([
      'home',
      'catalog',
      'course/freecad',
      'lesson/freecad/discovery/first-sketch',
    ])
    // Opening the course from its lesson goes back instead of looping.
    expect(push(stack, course).map(routeKey)).toEqual([
      'home',
      'catalog',
      'course/freecad',
    ])
    expect(push(stack, home)).toEqual([home])
    expect(pop(stack)).toHaveLength(3)
    expect(pop([home])).toEqual([home])
  })
})

describe('lesson presentation', () => {
  const freecad = learning.course as Course

  it('locates a lesson and its neighbours across modules', () => {
    expect(locateLesson(freecad, 'discovery', 'interface')).toMatchObject({
      moduleTitle: 'Découverte',
      position: 1,
      count: 2,
      previous: null,
      next: { lessonSlug: 'first-sketch' },
    })
    expect(locateLesson(freecad, 'parts', 'pad')).toMatchObject({
      previous: { moduleSlug: 'discovery', lessonSlug: 'first-sketch' },
      next: null,
    })
    expect(locateLesson(freecad, 'parts', 'missing')).toBeNull()
  })

  it('counts the steps done and what a tick records', () => {
    expect(bookmarkedStep(4, 3)).toBeUndefined()
    expect(bookmarkedStep(2, 3)).toBe(2)
    expect(bookmarkedStep(null, 3)).toBeUndefined()
    expect(doneSteps(null, 3, false)).toBe(0)
    expect(doneSteps(3, 3, false)).toBe(2)
    expect(doneSteps(1, 3, true)).toBe(3)
    expect(tickStep(1, 3)).toEqual({ bookmark: 2 })
    expect(tickStep(3, 3)).toEqual({ complete: true })
  })

  it('names the audiences of the courses', async () => {
    const i18n = await createI18n('fr')
    expect(audienceLabel(i18n.t, { minAge: 9, maxAge: null })).toBe('Dès 9 ans')
    expect(audienceLabel(i18n.t, { minAge: 10, maxAge: 10 })).toBe('10 ans')
    expect(audienceLabel(i18n.t, { minAge: 8, maxAge: 12 })).toBe('8–12 ans')
  })
})
