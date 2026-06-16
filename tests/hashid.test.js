import { describe, it, expect } from 'vitest'
import { identifyHash } from '../src/tools/hashid/logic.js'

describe('identifyHash', () => {
  it('flags a 32-hex string as MD5', () => {
    const names = identifyHash('d41d8cd98f00b204e9800998ecf8427e').map((h) => h.name)
    expect(names).toContain('MD5')
  })
  it('flags a 40-hex string as SHA-1', () => {
    expect(identifyHash('da39a3ee5e6b4b0d3255bfef95601890afd80709').map((h) => h.name)).toContain('SHA-1')
  })
  it('flags a 64-hex string as SHA-256', () => {
    const s = 'a'.repeat(64)
    expect(identifyHash(s).map((h) => h.name)).toContain('SHA-256')
  })
  it('returns empty for non-hash input', () => {
    expect(identifyHash('not a hash!!')).toEqual([])
  })
})
