import { describe, it, expect } from 'vitest'
import { compressionOps } from '../src/lib/operations/compression.js'
import { bytesToText, toBytes } from '../src/lib/bytes.js'

const byId = Object.fromEntries(compressionOps.map((o) => [o.id, o]))

// Build a gzip blob at test time using the platform CompressionStream so we don't
// hard-code binary. Skips gracefully if the runtime lacks CompressionStream.
async function gzip(text) {
  const cs = new CompressionStream('gzip')
  const stream = new Response(toBytes(text)).body.pipeThrough(cs)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

describe('compression ops', () => {
  it('gunzips a gzip blob', async () => {
    if (typeof CompressionStream === 'undefined') return
    const blob = await gzip('hello compression')
    const out = await byId['gunzip'].run(blob, {})
    expect(bytesToText(out)).toBe('hello compression')
  })
})
