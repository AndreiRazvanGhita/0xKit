import { describe, it, expect } from 'vitest'
import { singleByteBruteforce } from '../src/tools/xor/logic.js'
import { toBytes } from '../src/lib/bytes.js'

describe('xor single-byte brute-force', () => {
  it('recovers a flag XORed with one byte', () => {
    const plain = 'flag{xor_me}'
    const key = 0x42
    const ct = new Uint8Array(toBytes(plain).map((b) => b ^ key))
    const top = singleByteBruteforce(ct)
    const best = top.find((c) => c.text === plain)
    expect(best).toBeDefined()
    expect(best.key).toBe(key)
  })
})
