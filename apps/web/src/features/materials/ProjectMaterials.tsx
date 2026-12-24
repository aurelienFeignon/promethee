import { useId, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Alert, Box, Button, Chip, Stack, Typography } from '@mui/material'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ConflictError } from '@promethee/api-client'
import type { MaterialStatus, ProjectMaterial } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoMetaSx, raisedSx } from '../../theme'
import { AddMaterialForm } from './AddMaterialForm'
import { ConsumeDialog } from './ConsumeDialog'
import { EditMaterialDialog } from './EditMaterialDialog'
import { materialsKey, useMaterials, useRefreshMaterials } from './useMaterials'

/** The status is always written; colour and pictogram only reinforce it. */
const statusChip = {
  ok: { color: 'success', icon: 'check' },
  low: { color: 'warning', icon: 'warning' },
  short: { color: 'error', icon: 'warning' },
} as const satisfies Record<MaterialStatus, object>

type Notice = { severity: 'success' | 'warning'; text: string }

/**
 * Bill of materials of a project (Stitch « Poste 3 : Projets & BOM
 * Atelier »), as a list readable and operable with the keyboard: each line
 * tells its status in words, the planned quantity and the current stock.
 * Budget, sourcing, QR codes and the parts of the mock-up beyond the shared
 * inventory are not taken over.
 */
export function ProjectMaterials({
  userId,
  projectId,
  projectTitle,
}: {
  userId: string
  projectId: string
  projectTitle: string
}) {
  const { t, client, quantity, language } = useMaterials()
  const refresh = useRefreshMaterials(userId, projectId)
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [editing, setEditing] = useState<ProjectMaterial | null>(null)
  const [consuming, setConsuming] = useState(false)
  const consumeButton = useRef<HTMLButtonElement>(null)
  const bill = useQuery({
    queryKey: materialsKey(userId, projectId),
    queryFn: ({ signal }) => client.listProjectMaterials(projectId, signal),
    retry: false,
  })
  const removal = useMutation({
    mutationFn: (line: ProjectMaterial) =>
      client.removeProjectMaterial(projectId, line.id, line.version),
    onSuccess(_result, line) {
      setNotice({
        severity: 'success',
        text: t('removed', { name: line.item.name }),
      })
      heading.current?.focus()
    },
    onError(error, line) {
      if (error instanceof ConflictError)
        setNotice({
          severity: 'warning',
          text: t('removeConflict', { name: line.item.name }),
        })
    },
    onSettled: refresh,
  })
  const names = useMemo(
    () => new Intl.ListFormat(language, { type: 'conjunction' }),
    [language],
  )
  const entries = bill.data?.entries
  const short = entries?.filter(({ status }) => status === 'short') ?? []
  const listed = new Set(entries?.map(({ item }) => item.id))

  return (
    <SurfacePanel labelId={titleId}>
      <Stack spacing={3} sx={{ overflowWrap: 'anywhere' }}>
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center' }}
        >
          <Stack spacing={1} sx={{ flexGrow: 1, minWidth: '14rem' }}>
            <Typography
              id={titleId}
              ref={heading}
              tabIndex={-1}
              component="h2"
              variant="h5"
            >
              {t('title')}
            </Typography>
            <Typography color="text.secondary">{t('summary')}</Typography>
          </Stack>
          <Button
            ref={consumeButton}
            variant="contained"
            disabled={!entries?.length}
            onClick={() => {
              setNotice(null)
              setConsuming(true)
            }}
          >
            {t('consume')}
          </Button>
        </Stack>
        <QueryState
          loading={bill.isPending}
          loadingText={t('loading')}
          error={bill.error}
          fetching={bill.isFetching}
          retry={() => void bill.refetch()}
        />
        {notice && (
          <Alert
            severity={notice.severity}
            role="status"
            onClose={() => setNotice(null)}
          >
            {notice.text}
          </Alert>
        )}
        {entries?.length === 0 && (
          <Box>
            <Typography>{t('empty')}</Typography>
            <Typography color="text.secondary">{t('emptyDetail')}</Typography>
          </Box>
        )}
        {Boolean(entries?.length) && (
          <>
            <Typography
              role="status"
              sx={{ fontWeight: 600 }}
              color={short.length ? 'warning.main' : 'success.main'}
            >
              {t('count', { count: entries?.length })}
              {' · '}
              {short.length
                ? t('shortTotal', {
                    count: short.length,
                    list: names.format(
                      short.map(({ item, shortage }) =>
                        t('shortItem', {
                          name: item.name,
                          quantity: quantity(item.unit, shortage),
                        }),
                      ),
                    ),
                  })
                : t('allCovered')}
            </Typography>
            <Stack component="ul" spacing={2} sx={{ m: 0, p: 0 }}>
              {entries?.map((line) => (
                <MaterialLine
                  key={line.id}
                  line={line}
                  removing={removal.isPending}
                  onEdit={() => {
                    setNotice(null)
                    setEditing(line)
                  }}
                  onRemove={() => {
                    setNotice(null)
                    removal.mutate(line)
                  }}
                />
              ))}
            </Stack>
          </>
        )}
        <QueryState
          error={removal.error instanceof ConflictError ? null : removal.error}
          fetching={removal.isPending}
          retry={() => {
            if (removal.variables) removal.mutate(removal.variables)
          }}
        />
        {bill.data && (
          <AddMaterialForm
            userId={userId}
            projectId={projectId}
            listed={listed}
            onAdded={(line) =>
              setNotice({
                severity: 'success',
                text: t('added', { name: line.item.name }),
              })
            }
          />
        )}
      </Stack>
      {editing && (
        <EditMaterialDialog
          userId={userId}
          projectId={projectId}
          line={editing}
          onClose={() => setEditing(null)}
          onSaved={(line) => {
            setEditing(null)
            setNotice({
              severity: 'success',
              text: t('updated', { name: line.item.name }),
            })
          }}
        />
      )}
      {consuming && entries && (
        <ConsumeDialog
          userId={userId}
          projectId={projectId}
          projectTitle={projectTitle}
          lines={entries}
          onClose={() => {
            flushSync(() => setConsuming(false))
            consumeButton.current?.focus()
          }}
          onConsumed={(count) => {
            // Close the dialog first: while open, it keeps the focus.
            flushSync(() => {
              setConsuming(false)
              setNotice({ severity: 'success', text: t('consumed', { count }) })
            })
            heading.current?.focus()
          }}
        />
      )}
    </SurfacePanel>
  )
}

function MaterialLine({
  line,
  removing,
  onEdit,
  onRemove,
}: {
  line: ProjectMaterial
  removing: boolean
  onEdit: () => void
  onRemove: () => void
}) {
  const { t, quantity } = useMaterials()
  const { item } = line
  const chip = statusChip[line.status]
  const name = { name: item.name }
  return (
    <Stack component="li" spacing={2} sx={{ ...raisedSx, p: 3 }}>
      <Stack
        direction="row"
        spacing={2}
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: 'center' }}
      >
        <Typography component="h3" variant="h6" sx={{ flexGrow: 1 }}>
          {item.name}
        </Typography>
        <Chip
          color={chip.color}
          icon={<WorkshopIcon icon={chip.icon} />}
          label={t(`status${line.status}`, {
            quantity: quantity(item.unit, line.shortage),
          })}
        />
      </Stack>
      <Stack
        direction="row"
        spacing={3}
        useFlexGap
        sx={{ ...monoMetaSx, flexWrap: 'wrap' }}
      >
        <span>
          {t('planned', { quantity: quantity(item.unit, line.quantity) })}
        </span>
        <span>
          {t('inStock', { quantity: quantity(item.unit, item.quantity) })}
        </span>
        {line.status !== 'short' && (
          <span>
            {t('remaining', {
              quantity: quantity(item.unit, item.quantity - line.quantity),
            })}
          </span>
        )}
      </Stack>
      {line.note && (
        <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
          {line.note}
        </Typography>
      )}
      <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          aria-label={t('editLine', name)}
          onClick={onEdit}
        >
          {t('edit')}
        </Button>
        <Button
          component={Link}
          to={`/workshop/inventory?${new URLSearchParams({ search: item.name })}`}
          aria-label={t('openItem', name)}
        >
          {t('openInInventory')}
        </Button>
        <Button
          color="error"
          aria-label={t('removeLine', name)}
          disabled={removing}
          onClick={onRemove}
        >
          {t('remove')}
        </Button>
      </Stack>
    </Stack>
  )
}
