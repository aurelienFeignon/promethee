import { useEffect, useId, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ConflictError, maxInventoryQuantity } from '@promethee/api-client'
import type { InventoryItem, ProjectMaterial } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { inventoryKey, searchDelayMs } from '../inventory/useInventory'
import {
  plannedQuantity,
  useMaterials,
  useRefreshMaterials,
} from './useMaterials'

/**
 * Adds an inventory item to the bill: a searchable list of the items not
 * listed yet, the planned quantity and a note. The search reaches the API
 * after the same pause as the inventory filters.
 */
export function AddMaterialForm({
  userId,
  projectId,
  listed,
  onAdded,
}: {
  userId: string
  projectId: string
  /** Items already in the bill, left out of the choices. */
  listed: ReadonlySet<string>
  onAdded: (line: ProjectMaterial) => void
}) {
  const { t, client, quantity } = useMaterials()
  const refresh = useRefreshMaterials(userId, projectId)
  const titleId = useId()
  const [input, setInput] = useState('')
  const [search, setSearch] = useState('')
  const [item, setItem] = useState<InventoryItem | null>(null)
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    const next = input.trim()
    if (next === search) return
    const timer = setTimeout(() => setSearch(next), searchDelayMs)
    return () => clearTimeout(timer)
  }, [input, search])
  const choices = useQuery({
    queryKey: [...inventoryKey(userId), 'picker', search],
    queryFn: ({ signal }) => client.listInventory(1, { search }, signal),
    placeholderData: keepPreviousData,
    retry: false,
  })
  const value = plannedQuantity(amount, maxInventoryQuantity)
  const addition = useMutation({
    mutationFn: (chosen: InventoryItem) =>
      client.addProjectMaterial(projectId, {
        itemId: chosen.id,
        quantity: value!,
        note,
      }),
    onSuccess(line) {
      setItem(null)
      setInput('')
      setAmount('1')
      setNote('')
      setSubmitted(false)
      onAdded(line)
    },
    onSettled: refresh,
  })
  const options =
    choices.data?.entries.filter(({ id }) => !listed.has(id)) ?? []
  const emptyInventory =
    !search && !choices.isPlaceholderData && choices.data?.entries.length === 0
  // Another profile listed the item first: its line is in the bill now.
  const alreadyListed =
    addition.error instanceof ConflictError
      ? (addition.error as ConflictError<ProjectMaterial>).current
      : null

  return (
    <Stack component="section" aria-labelledby={titleId} spacing={3}>
      <Typography id={titleId} component="h3" variant="h6">
        {t('addTitle')}
      </Typography>
      {emptyInventory ? (
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography color="text.secondary">{t('emptyInventory')}</Typography>
          <Button component={Link} to="/workshop/inventory" variant="outlined">
            {t('openInventory')}
          </Button>
        </Stack>
      ) : (
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted(true)
            if (item && value && !addition.isPending) addition.mutate(item)
          }}
          sx={{
            display: 'grid',
            gap: 3,
            alignItems: 'start',
            gridTemplateColumns: { md: 'minmax(0, 2fr) minmax(0, 1fr)' },
          }}
        >
          <Autocomplete
            options={options}
            value={item}
            inputValue={input}
            onInputChange={(_event, next) => setInput(next)}
            onChange={(_event, next) => {
              setItem(next)
              addition.reset()
            }}
            // The API filters by name: every option it returns matches.
            filterOptions={(all) => all}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(option, chosen) => option.id === chosen.id}
            loading={choices.isFetching}
            loadingText={t('searching')}
            noOptionsText={t('noMatch')}
            renderOption={({ key, ...props }, option) => (
              <li key={key} {...props}>
                {t('itemOption', {
                  name: option.name,
                  quantity: quantity(option.unit, option.quantity),
                })}
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label={t('item')}
                required
                error={submitted && !item}
                helperText={
                  submitted && !item ? t('chooseItem') : t('itemHelp')
                }
                slotProps={{
                  ...params.slotProps,
                  htmlInput: { ...params.slotProps.htmlInput, maxLength: 100 },
                }}
              />
            )}
          />
          <TextField
            label={t('quantity')}
            value={amount}
            required
            onChange={(event) => setAmount(event.target.value.trim())}
            error={submitted && !value}
            helperText={
              submitted && !value
                ? t('invalidQuantity', { max: maxInventoryQuantity })
                : item
                  ? t('quantityUnit', {
                      unit: t(`inventory:unit${item.unit}`),
                    })
                  : ' '
            }
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          <TextField
            label={t('note')}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            sx={{ gridColumn: { md: '1 / -1' } }}
          />
          <Stack spacing={2} sx={{ gridColumn: { md: '1 / -1' } }}>
            <QueryState
              error={choices.error}
              fetching={choices.isFetching}
              retry={() => void choices.refetch()}
            />
            {alreadyListed && (
              <Alert severity="warning" role="alert">
                {t('alreadyListed', { name: alreadyListed.item.name })}
              </Alert>
            )}
            <QueryState
              error={alreadyListed ? null : addition.error}
              fetching={addition.isPending}
              retry={() => item && addition.mutate(item)}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={addition.isPending}
              sx={{ alignSelf: 'flex-start' }}
            >
              {t(addition.isPending ? 'adding' : 'add')}
            </Button>
          </Stack>
        </Box>
      )}
    </Stack>
  )
}
