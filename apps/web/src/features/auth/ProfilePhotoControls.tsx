import { useRef } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient, maxProfilePhotoBytes } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'

const formats = ['image/jpeg', 'image/png', 'image/webp']
const maxInputBytes = 10 * 1024 * 1024
const photoSize = 256

export const profilePhotoKey = (userId: string | undefined) =>
  ['profile-photo', userId] as const

async function preparePhoto(file: File) {
  if (!formats.includes(file.type) || file.size > maxInputBytes)
    throw new Error('Invalid profile photo')

  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = photoSize
    canvas.height = photoSize
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')

    const size = Math.min(bitmap.width, bitmap.height)
    context.fillStyle = '#fff'
    context.fillRect(0, 0, photoSize, photoSize)
    context.drawImage(
      bitmap,
      (bitmap.width - size) / 2,
      (bitmap.height - size) / 2,
      size,
      size,
      0,
      0,
      photoSize,
      photoSize,
    )
    const data = canvas.toDataURL('image/jpeg', 0.85)
    const prefix = 'data:image/jpeg;base64,'
    const image = data.slice(prefix.length)
    if (!data.startsWith(prefix) || atob(image).length > maxProfilePhotoBytes)
      throw new Error('Could not encode profile photo')
    return image
  } finally {
    bitmap.close()
  }
}

export function ProfilePhotoControls({
  userId,
  hasPhoto,
  loading,
}: {
  userId: string
  hasPhoto: boolean
  loading: boolean
}) {
  const { t, i18n } = useTranslation('auth')
  const input = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const queryKey = profilePhotoKey(userId)
  const change = useMutation({
    mutationFn: async (file: File | null) =>
      client.setProfilePhoto(file === null ? null : await preparePhoto(file)),
    onSuccess: async (photo) => {
      await queryClient.cancelQueries({ queryKey })
      if (queryClient.getQueryState(queryKey))
        queryClient.setQueryData(queryKey, photo)
    },
  })

  return (
    <Stack spacing={2}>
      <input
        ref={input}
        type="file"
        hidden
        accept={formats.join(',')}
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0]
          currentTarget.value = ''
          if (file) change.mutate(file)
        }}
      />
      <Button
        variant="outlined"
        disabled={loading || change.isPending}
        onClick={() => input.current?.click()}
      >
        {t(hasPhoto ? 'replacePhoto' : 'addPhoto')}
      </Button>
      {hasPhoto && (
        <Button disabled={change.isPending} onClick={() => change.mutate(null)}>
          {t('removePhoto')}
        </Button>
      )}
      <Typography variant="body2" color="text.secondary">
        {t('photoHelp')}
      </Typography>
      {change.isPending && (
        <Typography role="status">{t('photoSaving')}</Typography>
      )}
      {change.isSuccess && (
        <Typography role="status">
          {t(change.data.image ? 'photoSaved' : 'photoRemoved')}
        </Typography>
      )}
      {change.isError && <Alert severity="error">{t('photoError')}</Alert>}
    </Stack>
  )
}
