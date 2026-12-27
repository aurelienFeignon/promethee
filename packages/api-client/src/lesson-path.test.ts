import { describe, expect, it } from 'vitest'
import {
  ApiError,
  circuitLessonPaths,
  printLessonPaths,
  requiredLessonPath,
} from './index'

describe('the lesson a tool asks for first', () => {
  const required = (path: unknown) =>
    new ApiError('LESSON_REQUIRED', 409, { missing: 'rules', path } as never)

  it('links a lesson the tool knows', () => {
    expect(
      requiredLessonPath(required(printLessonPaths[1]), printLessonPaths),
    ).toBe(printLessonPaths[1])
    expect(
      requiredLessonPath(required(circuitLessonPaths[2]), circuitLessonPaths),
    ).toBe(circuitLessonPaths[2])
  })

  it('never links a path it does not know, nor another error', () => {
    expect(requiredLessonPath(required('/x'), printLessonPaths)).toBeUndefined()
    // A lesson of the other tool is not one of this tool.
    expect(
      requiredLessonPath(required(circuitLessonPaths[0]), printLessonPaths),
    ).toBeUndefined()
    expect(
      requiredLessonPath(required(undefined), printLessonPaths),
    ).toBeUndefined()
    expect(
      requiredLessonPath(
        new ApiError('TOO_YOUNG', 409, { path: printLessonPaths[0] } as never),
        printLessonPaths,
      ),
    ).toBeUndefined()
    expect(requiredLessonPath(new Error('x'), printLessonPaths)).toBeUndefined()
  })
})
