import { describe, expect, it, vi } from 'vitest'
import { retryOnUniqueViolation } from './unique'

const violation = () => Object.assign(new Error('Unique'), { code: 'P2002' })

describe('retryOnUniqueViolation', () => {
  it('runs the write again once after a unique violation', async () => {
    const write = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(violation())
      .mockResolvedValueOnce('updated')
    expect(await retryOnUniqueViolation(write)).toBe('updated')
    expect(write).toHaveBeenCalledTimes(2)
  })

  it('lets any other failure through, and a second violation too', async () => {
    const other = vi.fn(async () => {
      throw new Error('Disk full')
    })
    await expect(retryOnUniqueViolation(other)).rejects.toThrow('Disk full')
    expect(other).toHaveBeenCalledTimes(1)
    const twice = vi.fn(async () => {
      throw violation()
    })
    await expect(retryOnUniqueViolation(twice)).rejects.toMatchObject({
      code: 'P2002',
    })
    expect(twice).toHaveBeenCalledTimes(2)
  })
})
