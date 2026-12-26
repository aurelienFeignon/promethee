import { templateSourceSchema } from './stl-templates.js'
import box from '../../../content/stl-templates/box-with-lid.json'
import stand from '../../../content/stl-templates/phone-stand.json'
import keychain from '../../../content/stl-templates/text-keychain.json'

/**
 * The sheets of the reviewed templates (ADR 0006, T7), in the order the
 * library lists them, without their `.scad`: the API never runs one. Kept
 * out of the index so that a client without templates never bundles them.
 */
export const templateSources = [box, stand, keychain].map((sheet) =>
  templateSourceSchema.parse(sheet),
)

export const templateSource = (slug: string | undefined) =>
  templateSources.find((source) => source.slug === slug)

/** The youngest audience of the templates: below it, no template. */
export const youngestTemplateAge = Math.min(
  ...templateSources.map(({ audience }) => audience.minAge),
)
