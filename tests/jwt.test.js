import { describe, it, expect } from 'vitest'
import { base64urlToString } from '../src/lib/base64url.js'
import { decodeJwt, describeClaims } from '../src/tools/jwt/logic.js'

describe('base64url', () => {
  it('decodes base64url without padding', () => {
    // base64url of '{"a":1}' is eyJhIjoxfQ
    expect(base64urlToString('eyJhIjoxfQ')).toBe('{"a":1}')
  })
})

// header {"alg":"HS256","typ":"JWT"} . payload {"sub":"1","exp":2000000000} . sig
const TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoyMDAwMDAwMDAwfQ.abc'

describe('decodeJwt', () => {
  it('decodes header and payload', () => {
    const r = decodeJwt(TOKEN)
    expect(r.ok).toBe(true)
    expect(r.header.alg).toBe('HS256')
    expect(r.payload.sub).toBe('1')
  })

  it('rejects a malformed token', () => {
    expect(decodeJwt('not-a-jwt').ok).toBe(false)
  })
})

describe('describeClaims', () => {
  it('flags an expired token', () => {
    const past = { exp: 1000 } // 1970-ish
    expect(describeClaims(past, Date.now()).status).toBe('expired')
  })
  it('marks a far-future token valid', () => {
    expect(describeClaims({ exp: 2000000000 }, Date.now()).status).toBe('valid')
  })
})
