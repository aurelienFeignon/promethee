import { useMemo } from 'react'
import { View } from 'react-native'
import { parse, SvgAst, type XmlAST } from 'react-native-svg'
import type { createApiClient } from '@promethee/api-client'
import { designTokens } from '@promethee/design-tokens'
import { radius, space } from '../theme'

type Lesson = Awaited<
  ReturnType<ReturnType<typeof createApiClient>['getLesson']>
>
type Figure = NonNullable<Lesson['steps'][number]['figure']>

/**
 * The elements of the publication's white list
 * (`packages/contracts/src/svg-figure.ts`, which the app does not import):
 * anything else the parser of react-native-svg would read is not drawn.
 */
const drawn = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'title',
  'desc',
  'defs',
  'marker',
  'use',
  'linearGradient',
  'stop',
])

/** The four escapes of the rewritten SVG; react-native-svg keeps them. */
const escapes: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
}
const unescape = (text: string) =>
  text.replace(/&(?:amp|lt|gt|quot);/g, (escape) => escapes[escape]!)

/** Keeps the drawing elements only, their texts and values unescaped. */
export function keepDrawing(node: XmlAST): XmlAST {
  if (!drawn.has(node.tag)) return { ...node, children: [] }
  for (const [name, value] of Object.entries(node.props))
    if (typeof value === 'string') node.props[name] = unescape(value)
  node.children = node.children.flatMap<XmlAST | string>((child) =>
    typeof child === 'string'
      ? [unescape(child)]
      : drawn.has(child.tag)
        ? [keepDrawing(child)]
        : [],
  )
  return node
}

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
 * light sheet of the site, whatever the theme. The SVG was written again
 * at publication; the app still draws only the elements of its list.
 */
export function StepFigure({ figure }: { figure: Figure }) {
  const ast = useMemo(() => {
    try {
      const tree = parse(figure.svg, keepDrawing)
      return tree?.tag === 'svg' ? tree : null
    } catch {
      return null
    }
  }, [figure.svg])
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
        <SvgAst ast={ast} override={{ width: '100%', height: '100%' }} />
      </View>
    </View>
  )
}
