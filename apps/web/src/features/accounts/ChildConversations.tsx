import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  childConversationKey,
  childConversationsKey,
  errorCode,
} from '@promethee/api-client'
import type { Child } from '@promethee/api-client'
import { useApiClient } from '../../api'
import { QueryState } from '../../components/QueryState'
import { raisedSx } from '../../theme'
import { Markdown } from '../assistant/Markdown'

/**
 * A child's conversations with its assistant, read again by a guardian
 * (ADR 0006, T5): read only in a dialog, and deleted at once on request.
 */
export function ChildConversations({
  child,
  userId,
}: {
  child: Child
  userId: string
}) {
  const { t } = useTranslation(['accounts', 'errors', 'common'])
  const client = useApiClient()
  const queryClient = useQueryClient()
  const listKey = childConversationsKey(userId, child.id)
  const list = useQuery({
    queryKey: listKey,
    queryFn: ({ signal }) => client.listChildConversations(child.id, signal),
  })
  /** The session read, in a dialog. */
  const [reading, setReading] = useState<{ id: string; at: Date } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const closeReading = () => setReading(null)
  const closeDeleting = () => setDeleting(null)
  const remove = useMutation({
    mutationFn: (id: string) => client.deleteChildConversation(child.id, id),
    onSuccess: (_nothing, id) => {
      setReading(null)
      queryClient.removeQueries({
        queryKey: childConversationKey(userId, child.id, id),
      })
      return queryClient.invalidateQueries({ queryKey: listKey })
    },
  })

  return (
    <Stack spacing={2}>
      <Typography component="h3" variant="h6">
        {t('childConversationsTitle')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('childConversationsHelp')}
      </Typography>
      <QueryState
        loading={list.isPending}
        loadingText={t('childConversationsLoading')}
        error={list.error}
        fetching={list.isFetching}
        retry={() => void list.refetch()}
      />
      {remove.isError && (
        <Alert severity="error">{t(`errors:${errorCode(remove.error)}`)}</Alert>
      )}
      {remove.isSuccess && (
        <Typography role="status">{t('childConversationDeleted')}</Typography>
      )}
      {list.data?.length === 0 && (
        <Typography color="text.secondary">
          {t('childConversationsEmpty')}
        </Typography>
      )}
      {list.data && list.data.length > 0 && (
        <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
          {list.data.map((conversation) => {
            const at = new Date(conversation.updatedAt)
            return (
              <Box
                component="li"
                key={conversation.id}
                sx={{ ...raisedSx, listStyle: 'none', p: 2 }}
              >
                <Stack
                  direction="row"
                  spacing={2}
                  useFlexGap
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                  }}
                >
                  <Typography>{t('childConversationOn', { at })}</Typography>
                  <Stack direction="row" spacing={1}>
                    <Button
                      aria-label={t('childConversationReadLabel', { at })}
                      onClick={() => setReading({ id: conversation.id, at })}
                    >
                      {t('childConversationRead')}
                    </Button>
                    <Button
                      color="error"
                      disabled={remove.isPending}
                      onClick={() => setDeleting(conversation.id)}
                    >
                      {t('childConversationDelete')}
                    </Button>
                  </Stack>
                </Stack>
              </Box>
            )
          })}
        </Stack>
      )}
      <Dialog
        open={reading !== null}
        onClose={closeReading}
        fullWidth
        maxWidth="md"
        aria-labelledby={`child-read-${child.id}`}
      >
        <DialogTitle id={`child-read-${child.id}`}>
          {reading && t('childConversationOn', { at: reading.at })}
        </DialogTitle>
        <DialogContent>
          {reading && (
            <ConversationReader child={child} userId={userId} id={reading.id} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={closeReading}>{t('childConversationClose')}</Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={deleting !== null}
        onClose={closeDeleting}
        aria-labelledby={`child-delete-${child.id}`}
      >
        <DialogTitle id={`child-delete-${child.id}`}>
          {t('childConversationDeleteTitle')}
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('childConversationDeleteHelp')}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeDeleting}>{t('common:cancel')}</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              remove.mutate(deleting!)
              setDeleting(null)
            }}
          >
            {t('childConversationDelete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}

/** The messages of one session, read only. */
function ConversationReader({
  child,
  userId,
  id,
}: {
  child: Child
  userId: string
  id: string
}) {
  const { t } = useTranslation('accounts')
  const client = useApiClient()
  const detail = useQuery({
    queryKey: childConversationKey(userId, child.id, id),
    queryFn: ({ signal }) => client.getChildConversation(child.id, id, signal),
  })
  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <QueryState
        loading={detail.isPending}
        loadingText={t('childConversationsLoading')}
        error={detail.error}
        fetching={detail.isFetching}
        retry={() => void detail.refetch()}
      />
      {detail.data?.messages.length === 0 && (
        <Typography color="text.secondary">
          {t('childConversationEmpty')}
        </Typography>
      )}
      {detail.data && detail.data.messages.length > 0 && (
        <Stack
          component="ol"
          spacing={2}
          aria-label={t('childConversationsTitle')}
          sx={{ m: 0, p: 0 }}
        >
          {detail.data.messages.map((message) => (
            <Box
              component="li"
              key={message.id}
              sx={{
                listStyle: 'none',
                p: 2,
                borderRadius: 2,
                bgcolor:
                  message.role === 'USER' ? 'transparent' : 'background.paper',
              }}
            >
              <Typography variant="subtitle2" color="text.secondary">
                {message.role === 'USER'
                  ? child.displayName
                  : t('childConversationAssistant')}
              </Typography>
              {message.role === 'USER' ? (
                <Typography
                  sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {message.content}
                </Typography>
              ) : (
                <Markdown source={message.content} />
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Stack>
  )
}
