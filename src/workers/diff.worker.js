import { diffLines, diffWords, summarize } from '../tools/diff/logic.js'

self.onmessage = (e) => {
  const { id, payload } = e.data
  try {
    const { a, b } = payload
    const ops = diffLines(a, b)
    // Word-enrich changed blocks: pair each run of deletions with the run of
    // additions immediately following it, index by index.
    const enriched = []
    let i = 0
    while (i < ops.length) {
      if (ops[i].type === 'del') {
        let j = i
        while (j < ops.length && ops[j].type === 'del') j++
        let k = j
        while (k < ops.length && ops[k].type === 'add') k++
        const dels = ops.slice(i, j)
        const adds = ops.slice(j, k)
        for (let p = 0; p < dels.length; p++) {
          const add = adds[p]
          enriched.push(add ? { ...dels[p], words: diffWords(dels[p].text, add.text) } : dels[p])
        }
        for (let p = 0; p < adds.length; p++) {
          const del = dels[p]
          enriched.push(del ? { ...adds[p], words: diffWords(del.text, adds[p].text) } : adds[p])
        }
        i = k
      } else {
        enriched.push(ops[i])
        i++
      }
    }
    self.postMessage({ id, type: 'done', result: { ops: enriched, ...summarize(ops) } })
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message })
  }
}
