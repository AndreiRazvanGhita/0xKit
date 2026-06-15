import { describe, it, expect } from 'vitest'
import { operations, opById } from '../src/lib/operations/index.js'
import { runPipeline } from '../src/lib/pipeline.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

describe('registry', () => {
  it('exposes a flat list and a lookup', () => {
    expect(operations.length).toBeGreaterThan(15)
    expect(opById['to-base64']).toBeDefined()
    expect(opById['xor'].category).toBe('Crypto')
  })
})

describe('runPipeline', () => {
  it('threads bytes through ordered steps', async () => {
    // text -> base64 -> hex, then reverse: from-hex -> from-base64
    const r = await runPipeline(toBytes('hi'), [
      { opId: 'to-base64', params: {} },
      { opId: 'to-hex', params: {} },
      { opId: 'from-hex', params: {} },
      { opId: 'from-base64', params: {} },
    ])
    expect(r.ok).toBe(true)
    expect(bytesToText(r.output)).toBe('hi')
    expect(r.perStep).toHaveLength(4)
  })

  it('reports a failing step and stops', async () => {
    const r = await runPipeline(toBytes('not hex!'), [
      { opId: 'from-hex', params: {} },
      { opId: 'to-base64', params: {} },
    ])
    expect(r.ok).toBe(false)
    expect(r.perStep[0].ok).toBe(false)
    expect(r.perStep).toHaveLength(1)
    expect(r.error).toMatch(/hex/i)
  })

  it('errors on an unknown op id', async () => {
    const r = await runPipeline(toBytes('x'), [{ opId: 'nope', params: {} }])
    expect(r.ok).toBe(false)
    expect(r.error).toMatch(/unknown/i)
  })
})
