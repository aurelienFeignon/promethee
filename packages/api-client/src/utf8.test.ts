import { describe, expect, it } from 'vitest'
import { utf8Decoder } from './utf8'

const bytes = (...values: number[]) => Uint8Array.from(values)
const encode = (text: string) => new TextEncoder().encode(text)

describe('utf8Decoder', () => {
  it('uses the global TextDecoder when there is one', () => {
    const decode = utf8Decoder()
    expect(decode(bytes(0xc3), true) + decode(bytes(0xa9), false)).toBe('é')
  })

  // Hermes is not known to give TextDecoder: the stream of the assistant
  // must still read on Android.
  describe('without TextDecoder', () => {
    it('reads characters of 1 to 4 bytes cut between pieces', () => {
      const text = 'a é € 🔥'
      const all = encode(text)
      for (let cut = 0; cut <= all.length; cut++) {
        const decode = utf8Decoder(null)
        expect(
          decode(all.slice(0, cut), true) + decode(all.slice(cut), false),
        ).toBe(text)
      }
      const decode = utf8Decoder(null)
      expect(
        [...all].map((byte) => decode(bytes(byte), true)).join('') +
          decode(undefined, false),
      ).toBe(text)
    })

    it('replaces invalid and unfinished sequences as TextDecoder does', () => {
      const cases: number[][] = [
        [0x80],
        [0xff, 0x41],
        [0xc3, 0x41],
        [0xe2, 0x82],
        [0xf4, 0x90, 0x80, 0x80],
        [0xed, 0xa0, 0x80],
        [0xe0, 0x80, 0x41],
        [0xf0, 0x8f, 0xc3, 0xa9],
        [0xf8, 0xe2, 0x82, 0xac],
      ]
      for (const sequence of cases)
        expect(utf8Decoder(null)(bytes(...sequence), false)).toBe(
          new TextDecoder().decode(bytes(...sequence)),
        )
    })
  })
})
