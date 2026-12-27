import { memo, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Box, Link, Typography } from '@mui/material'
import {
  allowedAssistantLink,
  parseBlocks,
  parseInline,
} from '@promethee/api-client'
import type { MarkdownInline as Inline } from '@promethee/api-client'
import { monoFontFamily } from '../../theme'

/**
 * Restricted Markdown of the assistant (ADR 0006), made into React
 * elements and never into HTML: paragraphs, bold, italics, lists, inline
 * code and code blocks. A link opens only towards the domains of the list;
 * any other link, and any image, shows as its text. HTML in the source
 * stays text, escaped by React.
 */

const codeSx = {
  fontFamily: monoFontFamily,
  fontSize: '0.875em',
  px: 0.75,
  py: 0.25,
  borderRadius: 1,
  bgcolor: 'background.default',
} as const

function renderNodes(nodes: Inline[], prefix: string): ReactNode[] {
  return nodes.map((node, index) => {
    if (typeof node === 'string') return node
    const key = `${prefix}-${index}`
    switch (node.kind) {
      case 'code':
        return (
          <Box component="code" key={key} sx={codeSx}>
            {node.text}
          </Box>
        )
      case 'link':
        return (
          <Link
            key={key}
            href={node.href}
            {...(!node.href.startsWith('/') && {
              target: '_blank',
              rel: 'noopener noreferrer nofollow',
            })}
          >
            {renderNodes(node.children, key)}
          </Link>
        )
      case 'strong':
        return <strong key={key}>{renderNodes(node.children, key)}</strong>
      default:
        return <em key={key}>{renderNodes(node.children, key)}</em>
    }
  })
}

/** The inline elements of a text: emphasis, code and allowed links. */
const renderInline = (text: string, key: string) =>
  renderNodes(parseInline(text, allowedAssistantLink), key)

/** The assistant's text, rendered as React elements, read once per text. */
export const Markdown = memo(function Markdown({ source }: { source: string }) {
  const blocks = useMemo(() => parseBlocks(source), [source])
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        overflowWrap: 'anywhere',
        '& ul, & ol': { m: 0, pl: 5, display: 'grid', gap: 1 },
      }}
    >
      {blocks.map((block, index) => {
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
})
