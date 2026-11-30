import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export function PageHeading({
  title,
  summary,
  language,
}: {
  title: string
  summary?: string
  language?: string
}) {
  return (
    <Stack component="header" spacing={2} lang={language}>
      <Typography component="h1" variant="h1">
        {title}
      </Typography>
      {summary && <Typography color="text.secondary">{summary}</Typography>}
    </Stack>
  )
}
