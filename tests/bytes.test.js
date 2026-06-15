import { describe, it, expect } from 'vitest'
import { toBytes, bytesToText, bytesToHex, hexToBytes, printableRatio } from '../src/lib/bytes.js'

describe('bytes', () => {
  it('round-trips text', () => {
    expect(bytesToText(toBytes('héllo'))).toBe('héllo')
  })
  it('passes through Uint8Array unchanged', () => {
    const u = new Uint8Array([1, 2, 3])
    expect(toBytes(u)).toBe(u)
  })
  it('hex round-trips', () => {
    expect(bytesToHex(new Uint8Array([0, 255, 16]))).toBe('00ff10')
    expect([...hexToBytes('00ff10')]).toEqual([0, 255, 16])
  })
  it('ignores whitespace in hex and rejects bad input', () => {
    expect([...hexToBytes('00 ff 10')]).toEqual([0, 255, 16])
    expect(() => hexToBytes('zz')).toThrow()
    expect(() => hexToBytes('abc')).toThrow()
  })
  it('computes printable ratio', () => {
    expect(printableRatio(toBytes('abc'))).toBe(1)
    expect(printableRatio(new Uint8Array([0, 1, 2]))).toBe(0)
  })
})
