import { templateFontFile } from '@promethee/api-client'
import liberationSansBold from '../../../../../content/stl-templates/fonts/LiberationSans-Bold.ttf?url'

/**
 * The fonts the site serves to the templates that write text, by file
 * name (`openscad.font.file` of a sheet): Liberation Sans Bold 2.1.5, SIL
 * Open Font License 1.1, copied unchanged from the official release.
 */
export const templateFonts: Readonly<Record<string, string>> = {
  [templateFontFile]: liberationSansBold,
}
