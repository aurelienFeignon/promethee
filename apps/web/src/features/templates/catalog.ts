import { templateSourceSchema } from '@promethee/api-client'
import type { TemplateSource } from '@promethee/api-client'
import boxSheet from '../../../../../content/stl-templates/box-with-lid.json'
import boxScad from '../../../../../content/stl-templates/box-with-lid.scad?raw'
import standSheet from '../../../../../content/stl-templates/phone-stand.json'
import standScad from '../../../../../content/stl-templates/phone-stand.scad?raw'

/** A reviewed template: its sheet and its `.scad`, read as they are. */
export interface StlTemplate {
  source: TemplateSource
  scad: string
}

/** The templates of T7, in the order the library lists them. */
export const stlTemplates: readonly StlTemplate[] = [
  { source: templateSourceSchema.parse(boxSheet), scad: boxScad },
  { source: templateSourceSchema.parse(standSheet), scad: standScad },
]

export const findTemplate = (slug: string | undefined) =>
  stlTemplates.find(({ source }) => source.slug === slug)
