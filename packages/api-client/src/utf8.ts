/**
 * Decodes UTF-8 by pieces, as a stream comes: a character cut between two
 * pieces waits for the next one. The global `TextDecoder` does it when
 * the runtime has one. Hermes, the engine of the Android app, does not
 * provide it (ADR 0005): the decoder of the WHATWG Encoding standard below
 * then takes over, with the same U+FFFD for an invalid or unfinished
 * sequence.
 */
export function utf8Decoder(
  native: typeof TextDecoder | null = globalThis.TextDecoder ?? null,
): (bytes: Uint8Array | undefined, stream: boolean) => string {
  if (native) {
    const decoder = new native()
    return (bytes, stream) => decoder.decode(bytes, { stream })
  }
  // The state of a sequence lasts from a piece to the next.
  let point = 0
  let needed = 0
  let seen = 0
  let lower = 0x80
  let upper = 0xbf
  const reset = () => {
    point = needed = seen = 0
    lower = 0x80
    upper = 0xbf
  }
  /** A byte outside a sequence: a character, a start, or an error. */
  const begin = (byte: number) => {
    if (byte < 0x80) return String.fromCharCode(byte)
    if (byte >= 0xc2 && byte <= 0xdf) {
      needed = 1
      point = byte & 0x1f
    } else if (byte >= 0xe0 && byte <= 0xef) {
      if (byte === 0xe0) lower = 0xa0
      if (byte === 0xed) upper = 0x9f
      needed = 2
      point = byte & 0x0f
    } else if (byte >= 0xf0 && byte <= 0xf4) {
      if (byte === 0xf0) lower = 0x90
      if (byte === 0xf4) upper = 0x8f
      needed = 3
      point = byte & 0x07
    } else return '\uFFFD'
    return ''
  }
  return (bytes, stream) => {
    let text = ''
    for (const byte of bytes ?? []) {
      if (!needed) {
        text += begin(byte)
        continue
      }
      if (byte < lower || byte > upper) {
        // The sequence ends short; the byte is read again on its own.
        reset()
        text += '\uFFFD' + begin(byte)
        continue
      }
      lower = 0x80
      upper = 0xbf
      point = (point << 6) | (byte & 0x3f)
      if (++seen === needed) {
        text += String.fromCodePoint(point)
        reset()
      }
    }
    if (!stream && needed) {
      reset()
      text += '\uFFFD'
    }
    return text
  }
}
