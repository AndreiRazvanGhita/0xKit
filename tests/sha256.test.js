import { describe, it, expect } from 'vitest'
import { createSha256, sha256Hex } from '../src/lib/sha256.js'

const enc = (s) => new TextEncoder().encode(s)

describe('sha256', () => {
  it('hashes the empty string', () => {
    expect(sha256Hex(enc(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('hashes "abc"', () => {
    expect(sha256Hex(enc('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('matches across multiple update() chunks (block boundary)', () => {
    const full = enc('a'.repeat(200))
    const h = createSha256()
    h.update(full.subarray(0, 50))
    h.update(full.subarray(50, 130))
    h.update(full.subarray(130))
    expect(h.finalize()).toBe(sha256Hex(full))
  })
})
