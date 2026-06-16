import { runPipeline } from '../lib/pipeline.js'
import { toBytes, bytesToText, bytesToHex, printableRatio } from '../lib/bytes.js'
import { detect } from '../lib/magic.js'

// Handles { kind: 'run', input, steps }. (Phase 3 adds a 'magic' branch.)
self.onmessage = async (e) => {
  const { id, payload } = e.data
  try {
    if (payload.kind === 'run') {
      const r = await runPipeline(toBytes(payload.input), payload.steps)
      self.postMessage({
        id, type: 'done', result: {
          ok: r.ok, error: r.error || null,
          outputText: bytesToText(r.output), outputHex: bytesToHex(r.output),
          printable: printableRatio(r.output),
          perStep: r.perStep.map((s) => ({ opId: s.opId, ok: s.ok, error: s.error || null })),
        },
      })
    } else if (payload.kind === 'magic') {
      const guesses = await detect(toBytes(payload.input), { depth: payload.depth ?? 2 })
      self.postMessage({ id, type: 'done', result: { guesses } })
    } else {
      self.postMessage({ id, type: 'error', message: `unknown payload kind: ${payload.kind}` })
    }
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message })
  }
}
