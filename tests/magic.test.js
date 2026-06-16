import { describe, it, expect } from 'vitest'
import { scoreBytes, detect } from '../src/lib/magic.js'
import { toBytes } from '../src/lib/bytes.js'

describe('scoreBytes', () => {
  it('scores printable text above random bytes', () => {
    const text = scoreBytes(toBytes('the quick brown fox'))
    const rand = scoreBytes(new Uint8Array([200, 13, 99, 250, 1, 180, 77, 42]))
    expect(text.score).toBeGreaterThan(rand.score)
  })
  it('boosts flag markers', () => {
    expect(scoreBytes(toBytes('flag{found_it}')).score).toBeGreaterThan(scoreBytes(toBytes('hello world')).score)
  })
})

describe('detect', () => {
  it('finds a base64 decode at top rank', async () => {
    // base64 of "the secret flag is here"
    const b64 = btoa('the secret flag is here')
    const guesses = await detect(toBytes(b64), { depth: 1 })
    expect(guesses.length).toBeGreaterThan(0)
    expect(guesses[0].steps).toContain('from-base64')
    expect(guesses[0].preview).toMatch(/flag/)
  })
})
