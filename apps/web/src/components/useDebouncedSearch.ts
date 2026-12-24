import { useEffect, useRef, useState } from 'react'

/** Delay before a search typed in a field reaches the API. */
export const searchDelayMs = 300

/**
 * The trimmed search, once the typing has paused for `searchDelayMs`. The
 * first value applies at once (a search from a link). `onSearch` runs with
 * each new value, in the same update; the setter applies a value at once,
 * to clear the search for instance.
 */
export function useDebouncedSearch(
  text: string,
  onSearch?: (search: string) => void,
) {
  const [search, setSearch] = useState(() => text.trim())
  // The latest callback, without restarting the pause at each render.
  const callback = useRef(onSearch)
  useEffect(() => {
    callback.current = onSearch
  })
  useEffect(() => {
    const next = text.trim()
    if (next === search) return
    const timer = setTimeout(() => {
      setSearch(next)
      callback.current?.(next)
    }, searchDelayMs)
    return () => clearTimeout(timer)
  }, [text, search])
  return [search, setSearch] as const
}
