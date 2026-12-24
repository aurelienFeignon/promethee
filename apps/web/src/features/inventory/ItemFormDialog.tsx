import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material'
import { useForm } from 'react-hook-form'
import {
  inventoryCategories,
  inventoryUnits,
  maxInventoryQuantity,
  maxItemLocationLength,
  maxItemNameLength,
  maxItemNoteLength,
  parseWholeNumber,
} from '@promethee/api-client'
import type {
  InventoryCategory,
  InventoryItem,
  InventoryUnit,
} from '@promethee/api-client'
import { NativeSelectField } from '../../components/NativeSelectField'
import { QueryState } from '../../components/QueryState'
import { useFullScreenDialog } from '../../components/useFullScreenDialog'
import { useInventory, useInventoryWrite } from './useInventory'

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
  onSaved: (item: InventoryItem) => void
}) {
  const { t, client } = useInventory()
  const fullScreen = useFullScreenDialog()
  const form = useForm<Values>({ defaultValues: valuesOf(item) })
  const { errors } = form.formState
  const number = (required: boolean) => ({
    validate: (value: string) =>
      (!required && value === '') ||
      parseWholeNumber(value, 0, maxInventoryQuantity) !== null ||
      t('invalidNumber', { max: maxInventoryQuantity }),
  })
  const field = (
    name: keyof Values,
    options?: Parameters<typeof form.register>[1],
  ) => {
    const { ref, ...rest } = form.register(name, options)
    return { ...rest, inputRef: ref }
  }
  const write = useInventoryWrite<InventoryItem, Values>({
    userId,
    write: (values) => {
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
    onSuccess: onSaved,
    // The form shows the newer values: the person makes the change again.
    onConflict: (current) => form.reset(valuesOf(current)),
  })
  const save = write.mutation
  // The version the edit started from, or the newer one after a conflict.
  const version: number = write.current?.version ?? item?.version ?? 0
  const submit = form.handleSubmit((values) => save.mutate(values))
  const labels = item
    ? { idle: 'common:save', busy: 'common:saving' }
    : { idle: 'create', busy: 'creating' }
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
            {write.conflict && (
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
              slotProps={{ htmlInput: { maxLength: maxItemNameLength } }}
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
              slotProps={{ htmlInput: { maxLength: maxItemLocationLength } }}
            />
            <TextField
              {...field('note')}
              label={t('common:note')}
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: maxItemNoteLength } }}
            />
            <QueryState
              error={write.error}
              fetching={save.isPending}
              retry={() => void submit()}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>{t('common:cancel')}</Button>
          <Button type="submit" variant="contained" disabled={save.isPending}>
            {t(save.isPending ? labels.busy : labels.idle)}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
