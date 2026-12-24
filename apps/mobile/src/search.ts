import { useEffect, useRef, useState } from 'react'

/** Delay before a search typed in a field reaches the API, as on the site. */
const searchDelayMs = 300

/**
 * The trimmed search, once the typing has paused for `searchDelayMs`: a
 * copy of `apps/web/src/components/useDebouncedSearch.ts`, until a client
 * package shared by the web and the app (see ROADMAP). `onSearch` runs
 * with each new value; the setter applies a value at once, to clear the
 * search for instance.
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
