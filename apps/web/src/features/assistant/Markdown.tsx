import type { ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import { allowedAssistantLink } from '@promethee/api-client'
import { monoFontFamily } from '../../theme'
import { parseBlocks } from './markdown'

/**
 * Restricted Markdown of the assistant (ADR 0006), made into React
 * elements and never into HTML: paragraphs, bold, italics, lists, inline
 * code and code blocks. A link opens only towards the domains of the list;
 * any other link, and any image, shows as its text. HTML in the source
 * stays text, escaped by React.
 */

const inlinePattern =
  /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)|\[([^\]]+)\]\(\s*((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\s*\)|\*\*(?=\S)([\s\S]+?)\*\*|__(?=\S)([\s\S]+?)__|\*(?=\S)([^*]+?)\*|(?<![\p{L}\p{N}])_(?=\S)([^_]+?)_(?![\p{L}\p{N}])/gu

const codeSx = {
  fontFamily: monoFontFamily,
  fontSize: '0.875em',
  px: 0.75,
  py: 0.25,
  borderRadius: 1,
  bgcolor: 'background.default',
} as const

/** The inline elements of a text: emphasis, code and allowed links. */
function renderInline(text: string, prefix = 'i'): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  for (const match of text.matchAll(inlinePattern)) {
    const at = match.index
    if (at > last) nodes.push(text.slice(last, at))
    const key = `${prefix}-${at}`
    const [, ticks, code, alt, label, href, bold, boldAlt, italic, italicAlt] =
      match
    if (ticks)
      nodes.push(
        <Box component="code" key={key} sx={codeSx}>
          {code!.trim()}
        </Box>,
      )
    else if (alt !== undefined) {
      // No image, not even a remote one: its description only.
      if (alt) nodes.push(alt)
    } else if (label !== undefined) {
      const target = allowedAssistantLink(href!)
      const children = renderInline(label, key)
      nodes.push(
        target ? (
          <Link
            key={key}
            href={target}
            {...(!target.startsWith('/') && {
              target: '_blank',
              rel: 'noopener noreferrer nofollow',
            })}
          >
            {children}
          </Link>
        ) : (
          <Box component="span" key={key}>
            {children}
          </Box>
        ),
      )
    } else if (bold ?? boldAlt)
      nodes.push(
        <strong key={key}>{renderInline((bold ?? boldAlt)!, key)}</strong>,
      )
    else
      nodes.push(<em key={key}>{renderInline((italic ?? italicAlt)!, key)}</em>)
    last = at + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** The assistant's text, rendered as React elements. */
export function Markdown({ source }: { source: string }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        overflowWrap: 'anywhere',
        '& ul, & ol': { m: 0, pl: 5, display: 'grid', gap: 1 },
      }}
    >
      {parseBlocks(source).map((block, index) => {
        const key = `b${index}`
        switch (block.kind) {
          case 'code':
            return (
              <Box
                key={key}
                component="pre"
                sx={{
                  ...codeSx,
                  m: 0,
                  p: 3,
                  overflowX: 'auto',
                  whiteSpace: 'pre',
                }}
              >
                <code>{block.text}</code>
              </Box>
            )
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul'
            return (
              <Tag key={key}>
                {block.items.map((item, position) => (
                  <li key={position}>
                    {renderInline(item, `${key}-${position}`)}
                  </li>
                ))}
              </Tag>
            )
          }
          case 'heading':
            return (
              <Typography key={key} sx={{ fontWeight: 700 }}>
                {renderInline(block.text, key)}
              </Typography>
            )
          default:
            return (
              <Typography key={key}>{renderInline(block.text, key)}</Typography>
            )
        }
      })}
    </Box>
  )
}
