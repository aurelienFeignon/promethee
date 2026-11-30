import type { CourseSummary } from '@promethee/api-client'
import freecadArt from '../../assets/stitch/freecad.jpg'
import printingArt from '../../assets/stitch/3d-printing.jpg'
import electronicsArt from '../../assets/stitch/electronics.jpg'

export const courseArt = new Map([
  ['freecad', freecadArt],
  ['3d-printing', printingArt],
  ['electronics', electronicsArt],
])

export function featuredCourse(courses: CourseSummary[] | undefined) {
  return courses?.find(({ slug }) => slug === 'freecad') ?? courses?.[0]
}
