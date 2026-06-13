import { diffLines, diffWords, summarize } from '../tools/diff/logic.js'

self.onmessage = (e) => {
  const { id, payload } = e.data
  try {
    const { a, b } = payload
    const ops = diffLines(a, b)
    // Attach word-level diffs for adjacent del/add pairs (changed lines).
    const enriched = ops.map((op, idx) => {
      if (op.type === 'del' && ops[idx + 1] && ops[idx + 1].type === 'add') {
        return { ...op, words: diffWords(op.text, ops[idx + 1].text) }
      }
      return op
    })
    self.postMessage({ id, type: 'done', result: { ops: enriched, ...summarize(ops) } })
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message })
  }
}
