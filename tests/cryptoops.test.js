import { describe, it, expect } from 'vitest'
import { cryptoOps } from '../src/lib/operations/crypto.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const byId = Object.fromEntries(cryptoOps.map((o) => [o.id, o]))
const text = (id, input, params = {}) => bytesToText(byId[id].run(toBytes(input), params))

describe('crypto ops', () => {
  it('xor with a repeating key is self-inverse', () => {
    const once = text('xor', 'secret', { key: 'k', format: 'utf8' })
    expect(text('xor', once, { key: 'k', format: 'utf8' })).toBe('secret')
  })
  it('xor accepts a hex key', () => {
    expect(text('xor', 'A', { key: '00', format: 'hex' })).toBe('A')
  })
  it('rot-n shifts letters and wraps', () => {
    expect(text('rot-n', 'abc', { n: 1 })).toBe('bcd')
    expect(text('rot-n', 'xyz', { n: 3 })).toBe('abc')
  })
  it('rot-n 13 is ROT13 and self-inverse', () => {
    expect(text('rot-n', text('rot-n', 'Hello', { n: 13 }), { n: 13 })).toBe('Hello')
  })
  it('atbash maps a->z', () => {
    expect(text('atbash', 'abc')).toBe('zyx')
  })
  it('vigenere encrypt/decrypt round-trips', () => {
    const ct = text('vigenere', 'ATTACKATDAWN', { key: 'LEMON', mode: 'encrypt' })
    expect(ct).toBe('LXFOPVEFRNHR')
    expect(text('vigenere', ct, { key: 'LEMON', mode: 'decrypt' })).toBe('ATTACKATDAWN')
  })
  it('rail fence round-trips', () => {
    const ct = text('railfence', 'WEAREDISCOVEREDFLEEATONCE', { rails: 3, mode: 'encrypt' })
    expect(text('railfence', ct, { rails: 3, mode: 'decrypt' })).toBe('WEAREDISCOVEREDFLEEATONCE')
  })
})
