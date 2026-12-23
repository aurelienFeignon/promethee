import { useCallback, useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { createApiClient } from '@promethee/api-client'
import { resolveLocale } from '@promethee/i18n'
import { bookmarkKey, type LessonRef } from '../ReadingBookmark'

/** Quiet time before the step reached is written. */
export const bookmarkSaveDelay = 600

/**
 * Saves the player position as the reading bookmark. Moves closer than the
 * delay are merged into one write, the step already stored is never sent
 * again and a pending step is written when the player closes.
 */
export function useBookmarkSaver(lesson: LessonRef, stored: number | null) {
  const { i18n } = useTranslation()
  const queryClient = useQueryClient()
  const client = createApiClient({
    getLanguage: () => resolveLocale(i18n.resolvedLanguage),
  })
  const save = useMutation({
    mutationFn: (step: number) =>
      client.saveBookmark(
        lesson.courseSlug,
        lesson.moduleSlug,
        lesson.lessonSlug,
        step,
      ),
    onSuccess: (data) => queryClient.setQueryData(bookmarkKey(lesson), data),
  })
  const { mutate } = save
  const last = useRef(stored)
  const pending = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const step = pending.current
    pending.current = null
    if (step === null || step === last.current) return
    last.current = step
    mutate(step, {
      // Allows the same step to be sent again on the next move.
      onError: () => {
        last.current = null
      },
    })
  }, [mutate])

  const schedule = useCallback(
    (step: number) => {
      pending.current = step
      clearTimeout(timer.current)
      timer.current = setTimeout(flush, bookmarkSaveDelay)
    },
    [flush],
  )

  useEffect(() => flush, [flush])

  return {
    schedule,
    flush,
    failed: save.isError,
    retry: () => {
      pending.current = save.variables!
      flush()
    },
  }
}
