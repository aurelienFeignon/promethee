export function lessonPath(course: string, module: string, lesson: string) {
  return `/paths/${course}/modules/${module}/lessons/${lesson}`
}
