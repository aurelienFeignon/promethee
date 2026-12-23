import { useState } from 'react'
import { Button, Stack, Typography } from '@mui/material'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { designTokens } from '@promethee/design-tokens'
import { QueryState } from '../../components/QueryState'
import { NativeSelectField } from '../../components/NativeSelectField'

interface PickableFiles {
  isPending: boolean
  isFetching: boolean
  error: unknown
  data?: { entries: unknown[] }
  refetch: () => unknown
}

/** Native selector of library files with its submit action. */
export function ArtifactPicker({
  id,
  files,
  options,
  title,
  label,
  help,
  placeholder,
  emptyText,
  emptyLink,
  submitLabel,
  pending,
  error,
  disabled = false,
  onChange,
  onSubmit,
}: {
  id: string
  files: PickableFiles
  options: { id: string; label: string }[]
  title?: string
  label: string
  help: string
  placeholder: string
  emptyText: string
  emptyLink: string
  submitLabel: string
  pending: boolean
  error: unknown
  disabled?: boolean
  onChange: () => void
  onSubmit: (artifactId: string) => Promise<unknown>
}) {
  const { t } = useTranslation('library')
  const [selected, setSelected] = useState('')
  const submit = () => {
    if (selected && !pending)
      onSubmit(selected).then(
        () => setSelected(''),
        () => undefined,
      )
  }
  return (
    <Stack
      component="form"
      spacing={3}
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      {title && (
        <Typography component="h3" variant="h6">
          {title}
        </Typography>
      )}
      <QueryState
        loading={files.isPending}
        loadingText={t('loading')}
        error={files.error}
        fetching={files.isFetching}
        retry={() => void files.refetch()}
      />
      {files.data?.entries.length === 0 && (
        <Typography color="text.secondary">
          {emptyText}{' '}
          <Link to="/library" style={{ color: 'inherit' }}>
            {emptyLink}
          </Link>
        </Typography>
      )}
      {options.length > 0 && (
        <>
          <NativeSelectField
            id={id}
            label={label}
            value={selected}
            required
            disabled={pending || disabled}
            helperText={help}
            onChange={(event) => {
              onChange()
              setSelected(event.target.value)
            }}
          >
            <option value="">{placeholder}</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </NativeSelectField>
          <QueryState
            loading={false}
            loadingText=""
            error={error}
            fetching={pending}
            retry={submit}
          />
          <Button
            type="submit"
            variant="contained"
            disabled={!selected || pending || disabled}
            sx={{ alignSelf: 'flex-start', minHeight: designTokens.touchSize }}
          >
            {submitLabel}
          </Button>
        </>
      )}
    </Stack>
  )
}
