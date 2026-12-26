import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { inventoryCategories, maxInventorySearch } from '@promethee/api-client'
import type { InventoryCategory, InventoryItem } from '@promethee/api-client'
import { EmptyState } from '../../components/EmptyState'
import { NativeSelectField } from '../../components/NativeSelectField'
import { PageControls } from '../../components/PageControls'
import { PageHeading } from '../../components/PageHeading'
import { QueryState } from '../../components/QueryState'
import { SurfacePanel } from '../../components/SurfacePanel'
import { WorkshopIcon } from '../../components/WorkshopIcon'
import { monoMetaSx } from '../../theme'
import { AdjustDialog } from './AdjustDialog'
import { HistoryDialog } from './HistoryDialog'
import { ItemFormDialog } from './ItemFormDialog'
import { inventoryKey, useInventory, useInventoryWrite } from './useInventory'
import { useDebouncedSearch } from '../../components/useDebouncedSearch'

type Opened =
  | { kind: 'create' }
  | { kind: 'edit' | 'adjust' | 'history' | 'delete'; item: InventoryItem }

function ItemCard({
  item,
  open,
}: {
  item: InventoryItem
  open: (kind: Exclude<Opened['kind'], 'create'>, opener: HTMLElement) => void
}) {
  const { t, quantity } = useInventory()
  const id = useId()
  const name = { name: item.name }
  return (
    <SurfacePanel labelId={id} sx={{ height: '100%' }}>
      <Stack spacing={2} sx={{ height: '100%', overflowWrap: 'anywhere' }}>
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ flexWrap: 'wrap', alignItems: 'center' }}
        >
          <Typography
            component="p"
            variant="overline"
            color="info.main"
            sx={{ flexGrow: 1 }}
          >
            {t(`category${item.category}`)}
          </Typography>
          {item.lowStock && (
            <Chip
              color="warning"
              icon={<WorkshopIcon icon="warning" />}
              label={t('lowStock')}
            />
          )}
        </Stack>
        <Typography id={id} component="h2" variant="h6">
          {item.name}
        </Typography>
        <Typography variant="h5" component="p" color="primary.main">
          {t('inStock', { quantity: quantity(item.unit, item.quantity) })}
        </Typography>
        <Stack spacing={1} sx={monoMetaSx}>
          {item.lowStockThreshold !== null && (
            <span>
              {t('threshold', {
                quantity: quantity(item.unit, item.lowStockThreshold),
              })}
            </span>
          )}
          {item.location && (
            <span>{t('location', { location: item.location })}</span>
          )}
        </Stack>
        {item.note && (
          <Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
            {item.note}
          </Typography>
        )}
        <Stack
          direction="row"
          spacing={2}
          useFlexGap
          sx={{ flexWrap: 'wrap', mt: 'auto', pt: 2 }}
        >
          <Button
            variant="contained"
            aria-label={t('adjustItem', name)}
            onClick={(event) => open('adjust', event.currentTarget)}
          >
            {t('adjust')}
          </Button>
          <Button
            variant="outlined"
            aria-label={t('editItem', name)}
            onClick={(event) => open('edit', event.currentTarget)}
          >
            {t('common:edit')}
          </Button>
          <Button
            aria-label={t('historyItem', name)}
            onClick={(event) => open('history', event.currentTarget)}
          >
            {t('history')}
          </Button>
          <Button
            color="error"
            aria-label={t('deleteItem', name)}
            onClick={(event) => open('delete', event.currentTarget)}
          >
            {t('delete')}
          </Button>
        </Stack>
      </Stack>
    </SurfacePanel>
  )
}

function DeleteDialog({
  userId,
  item: initial,
  onClose,
  onDeleted,
}: {
  userId: string
  item: InventoryItem
  onClose: () => void
  onDeleted: () => void
}) {
  const { t, client, quantity } = useInventory()
  const write = useInventoryWrite<void>({
    userId,
    write: () => client.deleteInventoryItem(item.id, item.version),
    onSuccess: onDeleted,
  })
  // The version confirmed, or the newer state shown after a conflict.
  const item: InventoryItem = write.current ?? initial
  const removal = write.mutation
  return (
    // The page places the focus: the opener leaves with a deleted item.
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" disableRestoreFocus>
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
        {t('deleteTitle', { name: item.name })}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={3}>
          {write.conflict && (
            <Alert severity="warning" role="alert">
              {t('deleteConflict', {
                quantity: quantity(item.unit, item.quantity),
              })}
            </Alert>
          )}
          <DialogContentText>{t('deleteBody')}</DialogContentText>
          <QueryState
            error={write.error}
            fetching={removal.isPending}
            retry={() => removal.mutate()}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common:cancel')}</Button>
        <Button
          color="error"
          variant="contained"
          disabled={removal.isPending}
          onClick={() => removal.mutate()}
        >
          {t(removal.isPending ? 'deleting' : 'confirmDelete')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/**
 * Shared stock of the household workshop (Stitch « Nomenclature BOM &
 * Gestion des Stocks », without the project BOM, budget and scanner).
 */
export function InventoryPage({ userId }: { userId: string }) {
  const { t, client, quantity } = useInventory()
  const heading = useRef<HTMLHeadingElement>(null)
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState<InventoryCategory | ''>('')
  const [lowStock, setLowStock] = useState(false)
  // A link may open the page on a search (`?search=`), as the project
  // materials do for one item.
  const [params] = useSearchParams()
  // Bounded as the API bounds a search.
  const [searchText, setSearchText] = useState(() =>
    (params.get('search') ?? '').slice(0, maxInventorySearch),
  )
  // A new search starts again from the first page; an unchanged one (the
  // first render, spaces added) leaves the page alone.
  const [search, setSearch] = useDebouncedSearch(searchText, () => setPage(1))
  const [opened, setOpened] = useState<Opened | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // The button that opened the delete dialog, for a cancellation.
  const opener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    document.title = `${t('title')} · ${t('common:brand')}`
  }, [t])
  const filters = { category: category || undefined, lowStock, search }
  const filtered = Boolean(category || lowStock || search)
  const list = useQuery({
    queryKey: [...inventoryKey(userId), 'list', page, filters],
    queryFn: ({ signal }) => client.listInventory(page, filters, signal),
    // The previous results stay while a filter loads, without flashing.
    placeholderData: keepPreviousData,
    retry: false,
  })
  const close = () => setOpened(null)
  const done = (message: string) => {
    setOpened(null)
    setNotice(message)
  }
  const entries = list.data?.entries
  // A later page found empty, by a deletion or by another profile: go back
  // one. An empty page left in cache is being read again: wait for it.
  const emptyPage =
    page > 1 &&
    !list.isPlaceholderData &&
    !list.isFetching &&
    entries?.length === 0
  useEffect(() => {
    if (emptyPage) setPage((current) => current - 1)
  }, [emptyPage])

  return (
    <Stack component="main" spacing={4} sx={{ py: 2 }}>
      <Button
        component={Link}
        to="/projects"
        startIcon={<WorkshopIcon icon="previous" />}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('backToProjects')}
      </Button>
      <PageHeading
        eyebrow={t('eyebrow')}
        title={t('title')}
        summary={t('summary')}
        headingRef={heading}
        action={
          <Button
            variant="contained"
            startIcon={<WorkshopIcon icon="add" />}
            onClick={() => setOpened({ kind: 'create' })}
          >
            {t('newItem')}
          </Button>
        }
      />
      <Button
        component={Link}
        to="/workshop/circuit"
        variant="outlined"
        startIcon={<WorkshopIcon icon="diagram" />}
        sx={{ alignSelf: 'flex-start' }}
      >
        {t('circuitOpen')}
      </Button>
      {notice && (
        <Alert severity="success" role="status" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      <SurfacePanel>
        <Box
          role="search"
          aria-label={t('filters')}
          sx={{
            display: 'grid',
            gap: 3,
            alignItems: 'center',
            gridTemplateColumns: {
              md: 'minmax(0, 2fr) minmax(0, 1fr) auto',
            },
          }}
        >
          <TextField
            type="search"
            label={t('search')}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            slotProps={{ htmlInput: { maxLength: maxInventorySearch } }}
          />
          <NativeSelectField
            label={t('category')}
            value={category}
            onChange={(event) => {
              setCategory(
                inventoryCategories.find(
                  (option) => option === event.target.value,
                ) ?? '',
              )
              setPage(1)
            }}
          >
            <option value="">{t('allCategories')}</option>
            {inventoryCategories.map((option) => (
              <option key={option} value={option}>
                {t(`category${option}`)}
              </option>
            ))}
          </NativeSelectField>
          <FormControlLabel
            sx={{ minHeight: 48, mr: 0 }}
            control={
              <Checkbox
                checked={lowStock}
                onChange={(event) => {
                  setLowStock(event.target.checked)
                  setPage(1)
                }}
              />
            }
            label={t('lowStockOnly')}
          />
        </Box>
      </SurfacePanel>
      <QueryState
        loading={list.isPending}
        loadingText={t('loading')}
        error={list.error}
        fetching={list.isFetching}
        retry={() => void list.refetch()}
      />
      {entries && (
        <Typography role="status" color="text.secondary">
          {t('shown', { count: entries.length })}
        </Typography>
      )}
      {entries?.length === 0 &&
        !emptyPage &&
        (filtered ? (
          <EmptyState
            icon="inventory"
            title={t('noMatch')}
            action={
              <Button
                variant="outlined"
                onClick={() => {
                  setSearchText('')
                  setSearch('')
                  setCategory('')
                  setLowStock(false)
                  setPage(1)
                }}
              >
                {t('resetFilters')}
              </Button>
            }
          />
        ) : (
          <EmptyState icon="inventory" tone="primary" title={t('empty')}>
            {t('emptyDetail')}
          </EmptyState>
        ))}
      {Boolean(entries?.length) && (
        <Box
          component="ul"
          sx={{
            listStyle: 'none',
            p: 0,
            m: 0,
            display: 'grid',
            gap: 4,
            gridTemplateColumns: {
              sm: 'repeat(auto-fill, minmax(min(100%, 20rem), 1fr))',
            },
          }}
        >
          {entries?.map((item) => (
            <li key={item.id}>
              <ItemCard
                item={item}
                open={(kind, button) => {
                  opener.current = button
                  setNotice(null)
                  setOpened({ kind, item })
                }}
              />
            </li>
          ))}
        </Box>
      )}
      <PageControls
        page={page}
        hasMore={list.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      {(opened?.kind === 'create' || opened?.kind === 'edit') && (
        <ItemFormDialog
          userId={userId}
          item={opened.kind === 'edit' ? opened.item : undefined}
          onClose={close}
          onSaved={(item) =>
            done(
              t(opened.kind === 'edit' ? 'itemUpdated' : 'itemCreated', {
                name: item.name,
              }),
            )
          }
        />
      )}
      {opened?.kind === 'adjust' && (
        <AdjustDialog
          userId={userId}
          item={opened.item}
          onClose={close}
          onAdjusted={(item) =>
            done(
              t('itemAdjusted', {
                name: item.name,
                quantity: quantity(item.unit, item.quantity),
              }),
            )
          }
        />
      )}
      {opened?.kind === 'history' && (
        <HistoryDialog userId={userId} item={opened.item} onClose={close} />
      )}
      {opened?.kind === 'delete' && (
        <DeleteDialog
          userId={userId}
          item={opened.item}
          onClose={() => {
            close()
            opener.current?.focus()
          }}
          onDeleted={() => {
            // Close the dialog first: while open, it keeps the focus.
            flushSync(() => done(t('itemDeleted', { name: opened.item.name })))
            heading.current?.focus()
          }}
        />
      )}
    </Stack>
  )
}
