import { useState } from 'react'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  useMediaQuery,
} from '@mui/material'
import type { Theme } from '@mui/material/styles'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import {
  InventoryConflictError,
  inventoryCategories,
  inventoryUnits,
  maxInventoryQuantity,
} from '@promethee/api-client'
import type {
  InventoryCategory,
  InventoryItem,
  InventoryUnit,
} from '@promethee/api-client'
import { NativeSelectField } from '../../components/NativeSelectField'
import { QueryState } from '../../components/QueryState'
import { inventoryKey, useInventory } from './useInventory'

type Values = {
  name: string
  category: InventoryCategory
  unit: InventoryUnit
  quantity: string
  lowStockThreshold: string
  location: string
  note: string
}

function valuesOf(item?: InventoryItem): Values {
  return {
    name: item?.name ?? '',
    category: item?.category ?? 'FILAMENT',
    unit: item?.unit ?? 'PIECE',
    quantity: String(item?.quantity ?? 0),
    lowStockThreshold: item?.lowStockThreshold?.toString() ?? '',
    location: item?.location ?? '',
    note: item?.note ?? '',
  }
}

const wholeNumber = /^\d+$/

/**
 * Creation (with the initial quantity) or edition of the metadata. An edit
 * sends the version it started from; when another profile saved first, the
 * form shows the newer values and the person makes the change again.
 */
export function ItemFormDialog({
  userId,
  item,
  onClose,
  onSaved,
}: {
  userId: string
  /** The item to edit; none to create one. */
  item?: InventoryItem
  onClose: () => void
  onSaved: (item: InventoryItem, created: boolean) => void
}) {
  const { t, client } = useInventory()
  const queryClient = useQueryClient()
  const fullScreen = useMediaQuery((theme: Theme) =>
    theme.breakpoints.down('sm'),
  )
  // The version the edit started from; a conflict moves it to the newer one.
  const [version, setVersion] = useState(item?.version ?? 0)
  const [conflict, setConflict] = useState(false)
  const form = useForm<Values>({ defaultValues: valuesOf(item) })
  const { errors } = form.formState
  const number = (required: boolean) => ({
    validate: (value: string) =>
      (!required && value === '') ||
      (wholeNumber.test(value) && Number(value) <= maxInventoryQuantity) ||
      t('invalidNumber', { max: maxInventoryQuantity }),
  })
  const field = (
    name: keyof Values,
    options?: Parameters<typeof form.register>[1],
  ) => {
    const { ref, ...rest } = form.register(name, options)
    return { ...rest, inputRef: ref }
  }
  const save = useMutation({
    mutationFn: (values: Values) => {
      const metadata = {
        name: values.name,
        category: values.category,
        lowStockThreshold:
          values.lowStockThreshold === ''
            ? null
            : Number(values.lowStockThreshold),
        location: values.location,
        note: values.note,
      }
      return item
        ? client.updateInventoryItem(item.id, { ...metadata, version })
        : client.createInventoryItem({
            ...metadata,
            unit: values.unit,
            quantity: Number(values.quantity),
          })
    },
    onSuccess(saved) {
      void queryClient.invalidateQueries({ queryKey: inventoryKey(userId) })
      onSaved(saved, !item)
    },
    onError(error) {
      if (!(error instanceof InventoryConflictError)) return
      setConflict(true)
      setVersion(error.current.version)
      form.reset(valuesOf(error.current))
      void queryClient.invalidateQueries({ queryKey: inventoryKey(userId) })
    },
  })
  const submit = form.handleSubmit((values) => {
    setConflict(false)
    save.mutate(values)
  })
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
    >
      <form noValidate onSubmit={(event) => void submit(event)}>
        <DialogTitle>{t(item ? 'editTitle' : 'createTitle')}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={4}>
            {conflict && (
              <Alert severity="warning" role="alert">
                {t('editConflict')}
              </Alert>
            )}
            <TextField
              {...field('name', {
                validate: (value: string) =>
                  Boolean(value.trim()) || t('missingName'),
              })}
              label={t('name')}
              required
              autoFocus
              error={Boolean(errors.name)}
              helperText={errors.name?.message}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <NativeSelectField {...field('category')} label={t('category')}>
              {inventoryCategories.map((category) => (
                <option key={category} value={category}>
                  {t(`category${category}`)}
                </option>
              ))}
            </NativeSelectField>
            {/* The unit gives its meaning to the stock and the journal. */}
            <NativeSelectField
              {...field('unit')}
              label={t('unit')}
              disabled={Boolean(item)}
              helperText={item ? t('unitFixed') : undefined}
            >
              {inventoryUnits.map((unit) => (
                <option key={unit} value={unit}>
                  {t(`unit${unit}`)}
                </option>
              ))}
            </NativeSelectField>
            {!item && (
              <TextField
                {...field('quantity', number(true))}
                label={t('initialQuantity')}
                required
                error={Boolean(errors.quantity)}
                helperText={
                  errors.quantity?.message ?? t('initialQuantityHelp')
                }
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
            )}
            <TextField
              {...field('lowStockThreshold', number(false))}
              label={t('lowStockThreshold')}
              error={Boolean(errors.lowStockThreshold)}
              helperText={
                errors.lowStockThreshold?.message ?? t('thresholdHelp')
              }
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
            />
            <TextField
              {...field('location')}
              label={t('locationLabel')}
              helperText={t('locationHelp')}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              {...field('note')}
              label={t('note')}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: 1000 } }}
            />
            <QueryState
              error={
                save.error instanceof InventoryConflictError ? null : save.error
              }
              fetching={save.isPending}
              retry={() => void submit()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button type="submit" variant="contained" disabled={save.isPending}>
            {item
              ? t(save.isPending ? 'saving' : 'save')
              : t(save.isPending ? 'creating' : 'create')}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
