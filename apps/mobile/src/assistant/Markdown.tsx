import { memo, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Linking, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  allowedAssistantLink,
  parseBlocks,
  parseInline,
} from '@promethee/api-client'
import type { MarkdownInline } from '@promethee/api-client'
import { Button, Text } from '../components/ui'
import { routeOfPath } from '../navigation'
import type { Navigate } from '../navigation'
import { monoText, radius, space, usePalette } from '../theme'

/** A link of the text: where it goes and the words that name it. */
export interface TextLink {
  href: string
  label: string
}

/** The words of inline elements, without their marks. */
const wordsOf = (nodes: MarkdownInline[]): string =>
  nodes
    .map((node) =>
      typeof node === 'string'
        ? node
        : 'children' in node
          ? wordsOf(node.children)
          : node.text,
    )
    .join('')

const inlineOf = (text: string) => parseInline(text, allowedAssistantLink)

/** The allowed links of a text, once each, in their order. */
function linksOf(source: string): TextLink[] {
  const found = new Map<string, string>()
  const visit = (nodes: MarkdownInline[]) => {
    for (const node of nodes) {
      if (typeof node === 'string' || node.kind === 'code') continue
      if (node.kind === 'link' && !found.has(node.href))
        found.set(node.href, wordsOf(node.children) || node.href)
      visit(node.children)
    }
  }
  for (const block of parseBlocks(source)) {
    if (block.kind === 'code') continue
    for (const text of block.kind === 'list' ? block.items : [block.text])
      visit(inlineOf(text))
  }
  return [...found].map(([href, label]) => ({ href, label }))
}

/** Where a link opens: a path of the instance goes to the site. */
export const linkTarget = (server: string, href: string) =>
  href.startsWith('/') ? `${server}${href}` : href

/** Opens a page in the browser; a phone without one does nothing. */
export const openPage = (url: string) =>
  void Linking.openURL(url).catch(() => undefined)

/**
 * Inline elements as nested texts. A link is underlined only: a word in a
 * line is no 48 dp target, so its button follows the message.
 */
function Inline({ nodes }: { nodes: MarkdownInline[] }) {
  const palette = usePalette()
  return nodes.map((node, index): ReactNode => {
    if (typeof node === 'string') return node
    switch (node.kind) {
      case 'code':
        return (
          <Text
            key={index}
            style={{ ...monoText, backgroundColor: palette.inset }}
          >
            {node.text}
          </Text>
        )
      case 'link':
        return (
          <Text
            key={index}
            style={{ color: palette.primary, textDecorationLine: 'underline' }}
          >
            <Inline nodes={node.children} />
          </Text>
        )
      case 'strong':
        return (
          <Text key={index} style={{ fontWeight: '700' }}>
            <Inline nodes={node.children} />
          </Text>
        )
      default:
        return (
          <Text key={index} style={{ fontStyle: 'italic' }}>
            <Inline nodes={node.children} />
          </Text>
        )
    }
  })
}

/**
 * The assistant's restricted Markdown (ADR 0006), as on the site and with
 * its parser: paragraphs, headings in bold, lists, inline code and code
 * blocks, made into native texts and never into HTML. A link opens only
 * towards the domains of the list; any other link, and any image, stays
 * text.
 */
export const Markdown = memo(function Markdown({ source }: { source: string }) {
  const palette = usePalette()
  const blocks = useMemo(() => parseBlocks(source), [source])
  const body = { color: palette.text, fontSize: 16, lineHeight: 24 }
  return (
    <View style={{ gap: space(2) }}>
      {blocks.map((block, index) => {
        switch (block.kind) {
          case 'code':
            return (
              <Text
                key={index}
                style={{
                  ...monoText,
                  color: palette.text,
                  fontSize: 14,
                  padding: space(3),
                  borderRadius: radius.inset,
                  backgroundColor: palette.inset,
                }}
              >
                {block.text}
              </Text>
            )
          case 'list':
            return (
              <View key={index} style={{ gap: space(1) }}>
                {block.items.map((item, position) => (
                  <Text key={position} style={body}>
                    {block.ordered ? `${position + 1}. ` : '• '}
                    <Inline nodes={inlineOf(item)} />
                  </Text>
                ))}
              </View>
            )
          case 'heading':
            return (
              <Text key={index} style={{ ...body, fontWeight: '700' }}>
                <Inline nodes={inlineOf(block.text)} />
              </Text>
            )
          default:
            return (
              <Text key={index} style={body}>
                <Inline nodes={inlineOf(block.text)} />
              </Text>
            )
        }
      })}
    </View>
  )
})

/**
 * The buttons of the allowed links of an answer, after it: the site for a
 * path of the instance, the browser for a documentation page. Given
 * `navigate`, a path the app has a screen for opens it (`routeOfPath`):
 * the « Urgences » of a fixed answer to a child, for one.
 */
export function MessageLinks({
  source,
  server,
  navigate,
}: {
  source: string
  server: string
  navigate?: Navigate
}) {
  const { t } = useTranslation('mobile')
  const links = useMemo(() => linksOf(source), [source])
  if (!links.length) return null
  return (
    <View style={{ gap: space(1) }}>
      {links.map(({ href, label }) => (
        <Button
          key={href}
          variant="text"
          label={label}
          accessibilityLabel={t('openLink', { target: label })}
          onPress={() => {
            const route = navigate && routeOfPath(href)
            if (route) navigate(route)
            else openPage(linkTarget(server, href))
          }}
        />
      ))}
    </View>
  )
}
