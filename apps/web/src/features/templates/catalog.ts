import { templateSources } from '@promethee/api-client/template-catalog'
import type { TemplateSource } from '@promethee/api-client'
import boxScad from '../../../../../content/stl-templates/box-with-lid.scad?raw'
import standScad from '../../../../../content/stl-templates/phone-stand.scad?raw'

/** A reviewed template: its sheet and its `.scad`, read as they are. */
export interface StlTemplate {
  source: TemplateSource
  scad: string
}

const scads: Record<string, string> = {
  'box-with-lid': boxScad,
  'phone-stand': standScad,
}

/** The templates of T7, in the order the library lists them. */
export const stlTemplates: readonly StlTemplate[] = templateSources.map(
  (source) => ({ source, scad: scads[source.slug]! }),
)

export const findTemplate = (slug: string | undefined) =>
  stlTemplates.find(({ source }) => source.slug === slug)
