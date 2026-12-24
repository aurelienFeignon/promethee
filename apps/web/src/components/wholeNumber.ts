/** A whole number typed in a field, from `min` to `max`; null otherwise. */
export function parseWholeNumber(text: string, min: number, max: number) {
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= min && value <= max ? value : null
}
