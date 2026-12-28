/**
 * The texts of a lesson's quiz, as the site and the Android app show them
 * (ADR 0006, « Précisions des quiz », amended on 28/12). They name a tool
 * only when the lesson opens one (`opensTool`): elsewhere, the quiz checks
 * understanding and gates nothing. Keys of the `curriculum` namespace.
 */

/** The introduction above the three questions. */
export const quizIntroKey = (opensTool: boolean) =>
  opensTool ? 'quizIntro' : 'quizIntroCheck'

/**
 * The summary of an attempt: once passed, a lesson that opens a tool says
 * whether it counts for it yet, which takes its completion too.
 */
export function quizSummaryKey(
  passed: boolean,
  opensTool: boolean,
  completed: boolean,
) {
  if (!passed) return 'quizFailed'
  if (!opensTool) return 'quizPassedCheck'
  return completed ? 'quizPassedDone' : 'quizPassedComplete'
}
