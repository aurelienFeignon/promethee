import { useState } from 'react'
import { Button, IconButton, Tooltip } from '@mui/material'
import useMediaQuery from '@mui/material/useMediaQuery'
import type { Theme } from '@mui/material/styles'
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { credentialsKey } from '@promethee/api-client'
import { useApiClient, useInfo } from '../../api'
import { credentialsPath } from '../accounts/AccountLinks'
import { AssistantPanel } from './AssistantPanel'
import { useAssistantSubject } from './AssistantSubject'

/**
 * « Ask the assistant » in the header bar of an adult (ADR 0006, T3): it
 * opens the panel when the server holds a keyring key and the adult a
 * provider key, and leads to the keys page otherwise. On a lesson or a
 * project, the panel is about that element (T4). A child never sees it:
 * the assistant opens to children in T5.
 */
export function AssistantAction({
  userId,
  context,
}: {
  userId: string
  context: string
}) {
  const { t } = useTranslation('assistant')
  const client = useApiClient()
  const info = useInfo()
  const available = info.data?.aiAvailable === true
  const credentials = useQuery({
    queryKey: credentialsKey(userId),
    queryFn: ({ signal }) => client.listCredentials(signal),
    enabled: available,
  })
  const compact = useMediaQuery((theme: Theme) => theme.breakpoints.down('sm'))
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  // The lesson or the project shown, when the page declares one.
  const subject = useAssistantSubject()
  if (!info.isSuccess || (available && !credentials.isSuccess)) return null
  const icon = <AutoAwesomeOutlined />
  if (!available || !credentials.data?.length) {
    const label = t('addKey')
    return compact ? (
      <Tooltip title={label}>
        <IconButton component={Link} to={credentialsPath} aria-label={label}>
          {icon}
        </IconButton>
      </Tooltip>
    ) : (
      <Button component={Link} to={credentialsPath} startIcon={icon}>
        {label}
      </Button>
    )
  }
  const label = t('open')
  const show = () => {
    setOpened(true)
    setOpen(true)
  }
  return (
    <>
      {compact ? (
        <Tooltip title={label}>
          <IconButton onClick={show} aria-label={label}>
            {icon}
          </IconButton>
        </Tooltip>
      ) : (
        <Button variant="outlined" onClick={show} startIcon={icon}>
          {label}
        </Button>
      )}
      {/* Mounted once opened, and kept: a turn goes on while it is closed. */}
      {opened && (
        <AssistantPanel
          userId={userId}
          keys={credentials.data}
          open={open}
          onClose={() => setOpen(false)}
          context={
            subject
              ? t(
                  subject.context.kind === 'lesson'
                    ? 'aboutLesson'
                    : 'aboutProject',
                  { title: subject.label },
                )
              : context
          }
          subject={subject?.context}
        />
      )}
    </>
  )
}
