import { useId } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Link as RouterLink } from 'react-router-dom'
import { templatePath } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { SurfacePanel } from '../../components/SurfacePanel'
import { stlTemplates } from './catalog'

/** The reviewed templates, at the top of the library (T7). */
export function TemplatesSection() {
  const { t, i18n } = useTranslation('library')
  const locale = resolveLocale(i18n.resolvedLanguage)
  const id = useId()
  return (
    <SurfacePanel labelId={id}>
      <Stack spacing={3}>
        <Typography id={id} component="h2" variant="h5">
          {t('templatesTitle')}
        </Typography>
        <Typography color="text.secondary">{t('templatesHelp')}</Typography>
        <Stack
          component="ul"
          spacing={2}
          sx={{ m: 0, p: 0, listStyle: 'none' }}
        >
          {stlTemplates.map(({ source }) => (
            <Stack component="li" key={source.slug} spacing={1}>
              <Typography component="h3" variant="subtitle1">
                {source.title[locale]}
              </Typography>
              <Typography color="text.secondary">
                {source.summary[locale]}
              </Typography>
              <Button
                component={RouterLink}
                to={templatePath(source.slug)}
                variant="outlined"
                sx={{ alignSelf: 'flex-start' }}
              >
                {t('templateOpen', { title: source.title[locale] })}
              </Button>
            </Stack>
          ))}
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}
