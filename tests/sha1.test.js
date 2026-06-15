import { describe, it, expect } from 'vitest'
import { sha1 } from '../src/lib/sha1.js'

const enc = (s) => new TextEncoder().encode(s)

describe('sha1', () => {
  it('hashes the empty string', () => {
    expect(sha1(enc(''))).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709')
  })
  it('hashes "abc"', () => {
    expect(sha1(enc('abc'))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
  })
})
