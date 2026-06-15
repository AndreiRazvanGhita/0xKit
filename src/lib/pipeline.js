import { opById } from './operations/index.js'

// Run an ordered recipe over input bytes. Each step: { opId, params }. Operations
// may be sync or async (compression is async), so each result is awaited. On a
// step error the chain stops; per-step results up to the failure are returned.
export async function runPipeline(inputBytes, steps) {
  let current = inputBytes
  const perStep = []
  for (const step of steps) {
    const op = opById[step.opId]
    if (!op) {
      perStep.push({ opId: step.opId, ok: false, error: 'unknown operation' })
      return { ok: false, output: current, perStep, error: `unknown operation: ${step.opId}` }
    }
    try {
      current = await op.run(current, step.params || {})
      perStep.push({ opId: step.opId, ok: true, output: current })
    } catch (e) {
      perStep.push({ opId: step.opId, ok: false, error: e.message })
      return { ok: false, output: current, perStep, error: e.message }
    }
  }
  return { ok: true, output: current, perStep }
}
