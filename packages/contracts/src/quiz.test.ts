import { describe, expect, it } from 'vitest'
import {
  quizAnswersSchema,
  quizAttemptSchema,
  quizSchema,
  quizSourceSchema,
} from './index'

const text = {
  prompt: 'Que fait-on d’abord ?',
  choices: { a: 'On lit', b: 'On lance', c: 'On attend' },
  explanation: 'On lit la règle avec son adulte.',
}
const question = { correct: 'a', fr: text, en: text }
const source = {
  module: 'meet-the-machine',
  lesson: 'hello-printer',
  questions: [question, question, question],
}

describe('quiz source', () => {
  it('accepts three questions in French and English', () => {
    expect(quizSourceSchema.parse(source)).toEqual(source)
  })

  it.each([
    ['two questions', { ...source, questions: [question, question] }],
    [
      'four questions',
      { ...source, questions: [question, question, question, question] },
    ],
    [
      'a question without English',
      {
        ...source,
        questions: [question, question, { ...question, en: undefined }],
      },
    ],
    [
      'a fourth choice',
      {
        ...source,
        questions: [
          question,
          question,
          {
            ...question,
            fr: { ...text, choices: { ...text.choices, d: 'D' } },
          },
        ],
      },
    ],
    [
      'an unknown right choice',
      {
        ...source,
        questions: [question, question, { ...question, correct: 'd' }],
      },
    ],
    [
      'a prompt over 300 characters',
      {
        ...source,
        questions: [
          question,
          question,
          { ...question, en: { ...text, prompt: 'x'.repeat(301) } },
        ],
      },
    ],
    [
      'an explanation over 1200 characters',
      {
        ...source,
        questions: [
          question,
          question,
          { ...question, fr: { ...text, explanation: 'x'.repeat(1201) } },
        ],
      },
    ],
    ['an unknown field', { ...source, course: 'my-first-print' }],
    ['an invalid lesson slug', { ...source, lesson: 'Hello Printer' }],
  ])('refuses %s', (_name, value) => {
    expect(quizSourceSchema.safeParse(value).success).toBe(false)
  })
})

describe('quiz answers and results', () => {
  it('takes exactly three known choices', () => {
    expect(quizAnswersSchema.parse({ answers: ['a', 'b', 'c'] })).toEqual({
      answers: ['a', 'b', 'c'],
    })
    for (const answers of [
      ['a', 'b'],
      ['a', 'b', 'c', 'a'],
      ['a', 'b', 'd'],
    ])
      expect(quizAnswersSchema.safeParse({ answers }).success).toBe(false)
    expect(
      quizAnswersSchema.safeParse({ answers: ['a', 'b', 'c'], extra: 1 })
        .success,
    ).toBe(false)
  })

  it('gives an explanation to a wrong answer only', () => {
    const attempt = {
      answers: ['a', 'b', 'c'],
      passed: false,
      questions: [
        { correct: true },
        { correct: false, explanation: 'Relis l’étape 2.' },
        { correct: true },
      ],
    }
    expect(quizAttemptSchema.parse(attempt)).toEqual(attempt)
    expect(
      quizAttemptSchema.safeParse({
        ...attempt,
        questions: [{ correct: false }, ...attempt.questions.slice(1)],
      }).success,
    ).toBe(false)
  })

  it('reads the quiz without the right choices', () => {
    const read = {
      locale: 'fr',
      questions: [0, 1, 2].map(() => ({
        prompt: text.prompt,
        choices: text.choices,
      })),
      opensTool: false,
      passed: false,
      attempt: null,
    }
    expect(quizSchema.parse(read)).toEqual(read)
    expect(quizSchema.parse({ ...read, opensTool: true }).opensTool).toBe(true)
    // The API always says whether the lesson opens a tool.
    const { opensTool: _opensTool, ...withoutTool } = read
    expect(quizSchema.safeParse(withoutTool).success).toBe(false)
    // A question that would carry its right choice is refused.
    expect(
      quizSchema.safeParse({
        ...read,
        questions: read.questions.map((q) => ({ ...q, correct: 'a' })),
      }).success,
    ).toBe(false)
  })
})
