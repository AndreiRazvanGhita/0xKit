import { describe, it, expect } from 'vitest'
import { caesarTable, frequency, vigenereDecrypt, guessKeyLength } from '../src/tools/cipher/logic.js'
import { vigenereText } from '../src/lib/operations/crypto.js'

describe('cipher solver', () => {
  it('caesar table includes the right shift', () => {
    const table = caesarTable('KHOOR') // ROT3 of HELLO
    const hit = table.find((r) => r.text === 'HELLO')
    expect(hit).toBeDefined()
    expect(hit.n).toBe(23) // shifting ciphertext by 23 == decrypting ROT3
  })
  it('frequency counts letters', () => {
    const f = frequency('aabbbc')
    expect(f[0]).toEqual({ letter: 'B', count: 3 })
  })
  it('vigenere decrypt recovers plaintext', () => {
    expect(vigenereDecrypt('LXFOPVEFRNHR', 'LEMON')).toBe('ATTACKATDAWN')
  })
  it('guesses the key length of a vigenere ciphertext', () => {
    // Encrypt real English text with a 5-letter key; IC analysis should rank the
    // true period (5, or its multiple 10) near the top.
    const plain = ('the index of coincidence is a statistic that measures how letters ' +
      'are distributed in a text and it helps recover the length of a vigenere key').toUpperCase()
    const ct = vigenereText(plain, 'LEMON', false)
    const guess = guessKeyLength(ct, 10)
    expect(guess.slice(0, 3).map((g) => g.len)).toContain(5)
  })
})
