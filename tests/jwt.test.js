import { describe, it, expect } from 'vitest'
import { base64urlToString } from '../src/lib/base64url.js'

describe('base64url', () => {
  it('decodes base64url without padding', () => {
    // base64url of '{"a":1}' is eyJhIjoxfQ
    expect(base64urlToString('eyJhIjoxfQ')).toBe('{"a":1}')
  })
})
