import { useCallback, useEffect, useRef } from 'react'
import { useSaveBookmark, type LessonRef } from '../ReadingBookmark'

/** Quiet time before the step reached is written. */
export const bookmarkSaveDelay = 600

/**
 * Saves the player position as the reading bookmark. Moves closer than the
 * delay are merged into one write, the step already stored is never sent
 * again and a pending step is written when the player closes. Writes go one
 * at a time: those overtaken while another is in flight are dropped, so the
 * last answer applied is always the latest position.
 */
export function useBookmarkSaver(lesson: LessonRef, stored: number | null) {
  const save = useSaveBookmark(lesson)
  const { mutateAsync } = save
  const last = useRef(stored)
  const pending = useRef<number | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const queue = useRef(Promise.resolve())
  const latest = useRef(0)

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    const step = pending.current
    pending.current = null
    if (step === null || step === last.current) return
    last.current = step
    const write = ++latest.current
    // The chain outlives the player, so the write sent on closing still
    // waits for the previous one.
    queue.current = queue.current
      .then(() => (write === latest.current ? mutateAsync(step) : undefined))
      .then(undefined, () => {
        // Allows the same step to be sent again on the next move.
        if (write === latest.current) last.current = null
      })
  }, [mutateAsync])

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
      // A newer position waiting for its delay replaces the lost one.
      pending.current ??= save.variables!
      flush()
    },
  }
}
