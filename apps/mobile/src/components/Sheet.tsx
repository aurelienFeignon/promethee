import { View } from 'react-native'
import { sheetBlocks, sheetSpans } from '@promethee/api-client'
import { monoText, space, usePalette } from '../theme'
import { Text } from './ui'

/**
 * The reviewed texts of a sheet, as the site shows them (`Sheet.tsx`):
 * their paragraphs, their lists and their `code` spans in the mono face.
 * The words are those of the lessons, word for word.
 */

/** A reviewed text, its `code` spans in the mono face. */
export function SheetText({ text }: { text: string }) {
  const palette = usePalette()
  return (
    <Text style={{ color: palette.text, fontSize: 16, lineHeight: 24 }}>
      {sheetSpans(text).map(({ text: part, code }, index) =>
        code ? (
          <Text key={index} style={monoText}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  )
}

/** A line of a list: its marker, then its text, side by side. */
function Item({ marker, children }: { marker: string; children: string }) {
  const palette = usePalette()
  return (
    <View style={{ flexDirection: 'row', gap: space(2) }}>
      <Text
        // A bullet says nothing to TalkBack; a number tells the order.
        importantForAccessibility={marker === '•' ? 'no' : 'auto'}
        style={{ color: palette.muted, fontSize: 16, lineHeight: 24 }}
      >
        {marker}
      </Text>
      <View style={{ flex: 1, gap: space(1) }}>
        <SheetBlocks text={children} />
      </View>
    </View>
  )
}

/** A reviewed text, its paragraphs and its lists `- ` kept. */
function SheetBlocks({ text }: { text: string }) {
  return sheetBlocks(text).map((block, index) =>
    block.kind === 'list' ? (
      <View key={index} style={{ gap: space(1) }}>
        {block.items.map((item) => (
          <Item key={item} marker="•">
            {item}
          </Item>
        ))}
      </View>
    ) : (
      <SheetText key={index} text={block.text} />
    ),
  )
}

/** A list of reviewed texts, numbered unless `ordered` is false. */
export function SheetList({
  items,
  locale,
  ordered = true,
}: {
  items: readonly { fr: string; en: string }[]
  locale: 'fr' | 'en'
  ordered?: boolean
}) {
  return (
    <View style={{ gap: space(2) }}>
      {items.map((item, index) => (
        <Item key={item.fr} marker={ordered ? `${index + 1}.` : '•'}>
          {item[locale]}
        </Item>
      ))}
    </View>
  )
}
