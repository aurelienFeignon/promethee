import type { RewardId } from '@promethee/contracts'

interface Completion {
  completedAt: Date
  lesson: { module: { slug: string; course: { slug: string } } }
}

interface Rule {
  id: RewardId
  goal: number
  course?: string
  module?: string
}

// Targets are milestones of the published cursus. Keeping the targets fixed
// preserves earned badges if a module is extended. New milestones can be added.
const rules: Rule[] = [
  { id: 'first-lesson', goal: 1 },
  { id: 'five-lessons', goal: 5 },
  { id: 'ten-lessons', goal: 10 },
  { id: 'freecad-discovery', goal: 2, course: 'freecad', module: 'discovery' },
  { id: 'freecad-solids', goal: 2, course: 'freecad', module: 'solids' },
  { id: 'freecad-precision', goal: 3, course: 'freecad', module: 'precision' },
  {
    id: 'freecad-parametric',
    goal: 2,
    course: 'freecad',
    module: 'parametric-design',
  },
  { id: 'freecad-capstone', goal: 3, course: 'freecad', module: 'capstone' },
  { id: 'freecad-course', goal: 12, course: 'freecad' },
  { id: 'printing-course', goal: 3, course: '3d-printing' },
  { id: 'electronics-course', goal: 3, course: 'electronics' },
]

const pointsPerLesson = 10

export function learningRewards(completions: Completion[]) {
  const chronological = [...completions].sort(
    (first, second) =>
      first.completedAt.getTime() - second.completedAt.getTime(),
  )
  return {
    lessons: completions.length,
    points: completions.length * pointsPerLesson,
    badges: rules.map(({ id, goal, course, module }) => {
      const qualifying = chronological.filter(
        ({ lesson }) =>
          (!course || lesson.module.course.slug === course) &&
          (!module || lesson.module.slug === module),
      )
      return {
        id,
        goal,
        current: Math.min(goal, qualifying.length),
        earnedAt: qualifying[goal - 1]?.completedAt.toISOString() ?? null,
      }
    }),
  }
}
