import { describe, it, expect } from 'vitest'
import { detectFileType, hexDump, extractStrings } from '../src/tools/fileinspect/logic.js'

describe('file inspector', () => {
  it('detects PNG by magic bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2])
    expect(detectFileType(png).label).toBe('PNG image')
  })
  it('falls back to unknown', () => {
    expect(detectFileType(new Uint8Array([1, 2, 3])).label).toBe('Unknown')
  })
  it('hex dump formats offset/hex/ascii', () => {
    const lines = hexDump(new Uint8Array([0x41, 0x42, 0x43]))
    expect(lines[0]).toMatch(/^00000000/)
    expect(lines[0]).toMatch(/41 42 43/)
    expect(lines[0]).toMatch(/ABC/)
  })
  it('extracts printable strings of min length', () => {
    const bytes = new Uint8Array([1, 0x66, 0x6c, 0x61, 0x67, 0, 2, 0x68, 0x69])
    expect(extractStrings(bytes, 4)).toContain('flag')
    expect(extractStrings(bytes, 4)).not.toContain('hi')
  })
})
