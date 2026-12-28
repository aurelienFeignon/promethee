import { View } from 'react-native'
import { SvgXml } from 'react-native-svg'
import type { createApiClient } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { radius, space } from '../theme'

type Lesson = Awaited<
  ReturnType<ReturnType<typeof createApiClient>['getLesson']>
>
type Figure = NonNullable<Lesson['steps'][number]['figure']>

/**
 * Width over height of the figure, from the viewBox the publication made
 * sure of; square if it cannot be read.
 */
export function figureRatio(svg: string) {
  const box = /viewBox\s*=\s*["']([^"']+)["']/.exec(svg)?.[1]
  const [, , width = 0, height = 0] = (box ?? '').split(/[\s,]+/).map(Number)
  return width > 0 && height > 0 ? width / height : 1
}

/**
 * The figure of a step under its text, drawn by react-native-svg on the
 * light sheet of the site, whatever the theme. SvgXml draws shapes only:
 * no script runs in it.
 */
export function StepFigure({ figure }: { figure: Figure }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={figure.alt}
      style={{
        width: '100%',
        maxWidth: 560,
        padding: space(2),
        borderRadius: radius.inset,
        backgroundColor: designTokens.light.panel,
      }}
    >
      <View style={{ width: '100%', aspectRatio: figureRatio(figure.svg) }}>
        <SvgXml xml={figure.svg} width="100%" height="100%" />
      </View>
    </View>
  )
}
