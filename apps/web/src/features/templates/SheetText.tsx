import { Fragment } from 'react'
import { Box } from '@mui/material'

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
