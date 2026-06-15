import { describe, it, expect } from 'vitest'
import { encodingOps } from '../src/lib/operations/encoding.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const byId = Object.fromEntries(encodingOps.map((o) => [o.id, o]))
const run = (id, input, params = {}) => byId[id].run(toBytes(input), params)
const text = (id, input, params) => bytesToText(run(id, input, params))

describe('encoding ops', () => {
  it('base64 round-trips', () => {
    expect(text('to-base64', 'hello')).toBe('aGVsbG8=')
    expect(text('from-base64', 'aGVsbG8=')).toBe('hello')
  })
  it('hex round-trips', () => {
    expect(text('to-hex', 'AB')).toBe('4142')
    expect(text('from-hex', '4142')).toBe('AB')
  })
  it('binary round-trips', () => {
    expect(text('to-binary', 'A')).toBe('01000001')
    expect(text('from-binary', '01000001')).toBe('A')
  })
  it('decimal round-trips', () => {
    expect(text('to-decimal', 'AB')).toBe('65 66')
    expect(text('from-decimal', '65 66')).toBe('AB')
  })
  it('base32 round-trips', () => {
    expect(text('to-base32', 'foobar')).toBe('MZXW6YTBOI======')
    expect(text('from-base32', 'MZXW6YTBOI======')).toBe('foobar')
  })
  it('base58 round-trips', () => {
    const enc = text('to-base58', 'hello')
    expect(text('from-base58', enc)).toBe('hello')
  })
  it('base58 round-trips zero and leading-zero bytes', () => {
    for (const arr of [[0], [0, 0, 0], [0, 65], [0, 0, 1, 2]]) {
      const u = new Uint8Array(arr)
      const enc = byId['to-base58'].run(u, {})
      const dec = byId['from-base58'].run(enc, {})
      expect([...dec]).toEqual(arr)
    }
  })
  it('ascii85 round-trips', () => {
    const enc = text('to-ascii85', 'hello world')
    expect(text('from-ascii85', enc)).toBe('hello world')
  })
  it('url encodes/decodes', () => {
    expect(text('url-encode', 'a b&c')).toBe('a%20b%26c')
    expect(text('url-decode', 'a%20b%26c')).toBe('a b&c')
  })
  it('morse round-trips letters', () => {
    expect(text('to-morse', 'SOS')).toBe('... --- ...')
    expect(text('from-morse', '... --- ...')).toBe('SOS')
  })
  it('rot47 is self-inverse', () => {
    const once = text('rot47', 'Hello!')
    expect(text('rot47', once)).toBe('Hello!')
  })
})
