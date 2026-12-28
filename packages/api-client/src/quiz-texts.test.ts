import { describe, expect, it } from 'vitest'
import { quizIntroKey, quizSummaryKey } from './quiz-texts.js'

describe('texts of a quiz', () => {
  it('names the tool in the introduction only when the lesson opens one', () => {
    expect(quizIntroKey(true)).toBe('quizIntro')
    expect(quizIntroKey(false)).toBe('quizIntroCheck')
  })

  it.each([
    [false, true, true, 'quizFailed'],
    [false, false, false, 'quizFailed'],
    [true, true, true, 'quizPassedDone'],
    [true, true, false, 'quizPassedComplete'],
    [true, false, true, 'quizPassedCheck'],
    [true, false, false, 'quizPassedCheck'],
  ] as const)(
    'sums up passed %s, opening a tool %s, completed %s as %s',
    (passed, opensTool, completed, key) => {
      expect(quizSummaryKey(passed, opensTool, completed)).toBe(key)
    },
  )
})
