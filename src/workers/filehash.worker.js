import { createSha256 } from '../lib/sha256.js'

const CHUNK = 1024 * 1024 // 1 MiB

self.onmessage = async (e) => {
  const { id, payload } = e.data
  const file = payload.file
  try {
    const hash = createSha256()
    const total = file.size
    let processed = 0
    for (let start = 0; start < total; start += CHUNK) {
      const slice = file.slice(start, Math.min(start + CHUNK, total))
      const buf = await slice.arrayBuffer()
      hash.update(new Uint8Array(buf))
      processed += buf.byteLength
      self.postMessage({ id, type: 'progress', fraction: total ? processed / total : 1 })
    }
    self.postMessage({ id, type: 'done', result: { hex: hash.finalize() } })
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message })
  }
}
