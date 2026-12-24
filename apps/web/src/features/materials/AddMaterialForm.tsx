import { useId, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  maxInventoryQuantity,
  maxInventorySearch,
  maxMaterialNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type { InventoryItem, ProjectMaterial } from '@promethee/api-client'
import { QueryState } from '../../components/QueryState'
import { useDebouncedSearch } from '../../components/useDebouncedSearch'
import { useVersionedWrite } from '../../components/useVersionedWrite'
import { inventoryPickerKey } from '../inventory/useInventory'
import { useBillCache, useMaterials } from './useMaterials'

/**
 * Adds an inventory item to the bill: a searchable list of the items not
 * listed yet, the planned quantity and a note. The list is read once the
 * field is opened or focused, and the search reaches the API after the same
 * pause as the inventory filters.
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
  const cache = useBillCache(userId, projectId)
  const titleId = useId()
  const [input, setInput] = useState('')
  const [search] = useDebouncedSearch(input)
  const [active, setActive] = useState(false)
  const [item, setItem] = useState<InventoryItem | null>(null)
  const [amount, setAmount] = useState('1')
  const [note, setNote] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const choices = useQuery({
    // Out of the inventory key: the writes of the inventory leave it be.
    queryKey: [...inventoryPickerKey(userId), search],
    queryFn: ({ signal }) => client.listInventory(1, { search }, signal),
    enabled: active,
    placeholderData: keepPreviousData,
    retry: false,
  })
  const value = parseWholeNumber(amount, 1, maxInventoryQuantity)
  // A 409 holds the line another profile added first for the item.
  const addition = useVersionedWrite<
    ProjectMaterial,
    InventoryItem,
    ProjectMaterial
  >({
    write: (chosen) =>
      client.addProjectMaterial(projectId, {
        itemId: chosen.id,
        quantity: value!,
        note,
      }),
    onSuccess(line) {
      cache.put(line)
      setItem(null)
      setInput('')
      setAmount('1')
      setNote('')
      setSubmitted(false)
      onAdded(line)
    },
    onSettled: cache.settle,
  })
  const add = addition.mutation
  const options =
    choices.data?.entries.filter(({ id }) => !listed.has(id)) ?? []
  const emptyInventory =
    !search && !choices.isPlaceholderData && choices.data?.entries.length === 0

  return (
    <Stack component="section" aria-labelledby={titleId} spacing={3}>
      <Typography id={titleId} component="h3" variant="h6">
        {t('addTitle')}
      </Typography>
      <Box
        component="form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          setSubmitted(true)
          if (item && value && !add.isPending) add.mutate(item)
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
          onOpen={() => setActive(true)}
          onFocus={() => setActive(true)}
          onInputChange={(_event, next) => setInput(next)}
          onChange={(_event, next) => {
            setItem(next)
            add.reset()
          }}
          // The API filters by name: every option it returns matches.
          filterOptions={(all) => all}
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, chosen) => option.id === chosen.id}
          loading={choices.isFetching}
          loadingText={t('searching')}
          noOptionsText={t(emptyInventory ? 'emptyInventory' : 'noMatch')}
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
              helperText={submitted && !item ? t('chooseItem') : t('itemHelp')}
              slotProps={{
                ...params.slotProps,
                htmlInput: {
                  ...params.slotProps.htmlInput,
                  maxLength: maxInventorySearch,
                },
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
          label={t('common:note')}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          slotProps={{ htmlInput: { maxLength: maxMaterialNoteLength } }}
          sx={{ gridColumn: { md: '1 / -1' } }}
        />
        <Stack spacing={2} sx={{ gridColumn: { md: '1 / -1' } }}>
          {emptyInventory && (
            <Stack
              direction="row"
              spacing={2}
              useFlexGap
              sx={{ flexWrap: 'wrap', alignItems: 'center' }}
            >
              <Typography color="text.secondary">
                {t('emptyInventory')}
              </Typography>
              <Button
                component={Link}
                to="/workshop/inventory"
                variant="outlined"
              >
                {t('openInventory')}
              </Button>
            </Stack>
          )}
          <QueryState
            error={choices.error}
            fetching={choices.isFetching}
            retry={() => void choices.refetch()}
          />
          {addition.conflict && addition.current && (
            <Alert severity="warning" role="alert">
              {t('alreadyListed', { name: addition.current.item.name })}
            </Alert>
          )}
          <QueryState
            error={addition.error}
            fetching={add.isPending}
            retry={() => item && add.mutate(item)}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={add.isPending}
            sx={{ alignSelf: 'flex-start' }}
          >
            {t(add.isPending ? 'adding' : 'add')}
          </Button>
        </Stack>
      </Box>
    </Stack>
  )
}
