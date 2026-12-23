export function lessonPath(course: string, module: string, lesson: string) {
  return `/paths/${course}/modules/${module}/lessons/${lesson}`
}

/** Step-by-step player of a lesson. */
export function lessonPlayPath(course: string, module: string, lesson: string) {
  return `${lessonPath(course, module, lesson)}/play`
}

/** Navigation state read by the player: `fromStart` ignores the bookmark. */
export interface PlayerState {
  fromStart?: boolean
}
