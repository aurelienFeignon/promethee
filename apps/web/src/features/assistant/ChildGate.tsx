import { useState } from 'react'
import type { ReactNode } from 'react'
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material'
import LockOutlined from '@mui/icons-material/LockOutlined'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { assistantNotice, maxParentCodeInput } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { raisedSx } from '../../theme'
import { helpPaths } from '../help/HelpPages'

/**
 * The two help pages a child may need beside its assistant: whom to call
 * now, and what the assistant does with what it writes (T5).
 */
export function ChildHelpLinks({ onNavigate }: { onNavigate: () => void }) {
  const { t } = useTranslation('assistant')
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Button
        size="small"
        color="error"
        component={Link}
        to={helpPaths.emergency}
        onClick={onNavigate}
      >
        {t('emergencyLink')}
      </Button>
      <Button
        size="small"
        component={Link}
        to={helpPaths.aiAndData}
        onClick={onNavigate}
      >
        {t('aiDataLink')}
      </Button>
    </Stack>
  )
}

/** A card of the panel that stands in for the conversation. */
function GateCard({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ ...raisedSx, p: 4, borderRadius: 4, mt: 3 }}>
      <Stack spacing={3}>{children}</Stack>
    </Box>
  )
}

/**
 * No parent opened the assistant: a card, outside the conversation, with
 * no field to type in. `closed` tells that it was just closed mid-answer.
 */
export function LockedCard({ closed }: { closed: boolean }) {
  const { t } = useTranslation('assistant')
  return (
    <GateCard>
      {closed && (
        <Alert severity="warning" role="status">
          {t('childClosed')}
        </Alert>
      )}
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <LockOutlined color="disabled" />
        <Typography>{t('childLocked')}</Typography>
      </Stack>
    </GateCard>
  )
}

/**
 * The session the API closed, after an escalation or in another sign-in
 * (AUTONOMOUS mode): no field, a new session on request.
 */
export function SessionEndedCard({ onRestart }: { onRestart: () => void }) {
  const { t } = useTranslation('assistant')
  return (
    <GateCard>
      <Typography role="status">{t('childSessionEnded')}</Typography>
      <Button
        variant="outlined"
        onClick={onRestart}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('newSession')}
      </Button>
    </GateCard>
  )
}

/** The child's own agreement to the notice, before its first conversation. */
export function AssentCard({
  onAssent,
  busy,
  problem,
}: {
  onAssent: () => void
  busy: boolean
  problem: ReactNode
}) {
  const { t, i18n } = useTranslation('assistant')
  const paragraphs = assistantNotice.child[resolveLocale(i18n.resolvedLanguage)]
  return (
    <GateCard>
      <Typography component="h3" variant="h6">
        {t('childAssentTitle')}
      </Typography>
      {paragraphs.map((paragraph) => (
        <Typography key={paragraph}>{paragraph}</Typography>
      ))}
      {problem}
      <Button
        variant="contained"
        disabled={busy}
        onClick={onAssent}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('childAssent')}
      </Button>
    </GateCard>
  )
}

/**
 * WITH_ADULT mode: a session starts once the adult typed the parent code
 * on the child's device. The code is never kept in the page.
 */
export function ParentCodeGate({
  onStart,
  busy,
  problem,
}: {
  onStart: (code: string) => Promise<void>
  busy: boolean
  problem: ReactNode
}) {
  const { t } = useTranslation('assistant')
  const [code, setCode] = useState('')
  return (
    <GateCard>
      <Stack
        component="form"
        spacing={3}
        onSubmit={(event) => {
          event.preventDefault()
          void onStart(code).then(() => setCode(''))
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          <LockOutlined color="info" />
          <Typography>{t('childCodeHelp')}</Typography>
        </Stack>
        {problem}
        <TextField
          id="assistant-parent-code"
          type="password"
          label={t('childCodeLabel')}
          value={code}
          onChange={(event) => setCode(event.target.value)}
          required
          autoComplete="off"
          slotProps={{
            htmlInput: {
              inputMode: 'numeric',
              maxLength: maxParentCodeInput,
            },
          }}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={busy || !code}
          sx={{ alignSelf: 'flex-start' }}
        >
          {t('childStart')}
        </Button>
      </Stack>
    </GateCard>
  )
}
