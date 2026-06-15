import { describe, it, expect } from 'vitest'
import { md5 } from '../src/lib/md5.js'

const enc = (s) => new TextEncoder().encode(s)

describe('md5', () => {
  it('hashes the empty string', () => {
    expect(md5(enc(''))).toBe('d41d8cd98f00b204e9800998ecf8427e')
  })
  it('hashes "abc"', () => {
    expect(md5(enc('abc'))).toBe('900150983cd24fb0d6963f7d28e17f72')
  })
  it('hashes a longer message spanning blocks', () => {
    expect(md5(enc('The quick brown fox jumps over the lazy dog')))
      .toBe('9e107d9d372bb6826bd81d3542a419d6')
  })
})
