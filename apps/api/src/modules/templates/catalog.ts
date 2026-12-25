import { templateSourceSchema } from '@promethee/contracts'
import box from '../../../../../content/stl-templates/box-with-lid.json'
import stand from '../../../../../content/stl-templates/phone-stand.json'

/**
 * The sheets of the reviewed templates (ADR 0006, T7), without their
 * `.scad`: the API never runs one. They name the template of an upload
 * and give the assistant the parameters it may suggest.
 */
export const templateSources = [box, stand].map((sheet) =>
  templateSourceSchema.parse(sheet),
)

export const templateSource = (slug: string) =>
  templateSources.find((source) => source.slug === slug)
