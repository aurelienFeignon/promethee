import { Fragment, useId } from 'react'
import type { ReactNode } from 'react'
import { Box, Stack, Typography } from '@mui/material'
import { SurfacePanel } from '../../components/SurfacePanel'

/**
 * The reviewed texts of a sheet, shared by the templates (T7) and the
 * print slip (T8): their `code` spans, their paragraphs and their lists.
 */

/** A reviewed text, its `code` spans written as code. */
export function SheetText({ text }: { text: string }) {
  return (
    <>
      {text.split('`').map((part, index) =>
        index % 2 ? (
          <Box component="code" key={index} sx={{ fontFamily: 'monospace' }}>
            {part}
          </Box>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  )
}

/** A reviewed text, its paragraphs and its lists `- ` kept. */
function SheetBlocks({ text }: { text: string }) {
  const blocks = text.split('\n\n')
  if (blocks.length === 1 && !text.startsWith('- '))
    return <SheetText text={text} />
  return (
    <Stack spacing={1} component="span">
      {blocks.map((block) => {
        const lines = block.split('\n')
        if (lines.every((line) => line.startsWith('- ')))
          return (
            <Box
              component="ul"
              key={block}
              sx={{ m: 0, pl: 5, display: 'grid', gap: 1 }}
            >
              {lines.map((line) => (
                <li key={line}>
                  <SheetText text={line.slice(2)} />
                </li>
              ))}
            </Box>
          )
        return (
          <span key={block}>
            <SheetText text={block} />
          </span>
        )
      })}
    </Stack>
  )
}

/** A list of reviewed texts, in their order unless `ordered` is false. */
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
    <Box
      component={ordered ? 'ol' : 'ul'}
      sx={{ m: 0, pl: 5, display: 'grid', gap: 2 }}
    >
      {items.map((item) => (
        <Typography component="li" key={item.fr}>
          <SheetBlocks text={item[locale]} />
        </Typography>
      ))}
    </Box>
  )
}

/** A titled panel of a sheet; `warning` for the safety. */
export function Section({
  title,
  children,
  warning = false,
}: {
  title: string
  children: ReactNode
  warning?: boolean
}) {
  const id = useId()
  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography
          id={id}
          component="h2"
          variant="h5"
          color={warning ? 'warning.main' : undefined}
        >
          {title}
        </Typography>
        {children}
      </Stack>
    </SurfacePanel>
  )
}

/** The size of a part, as the texts name its three axes. */
export const sizeOf = ([x, y, z]: readonly [number, number, number]) => ({
  x,
  y,
  z,
})
