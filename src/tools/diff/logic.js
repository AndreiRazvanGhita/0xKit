// Line/word diff via Longest Common Subsequence. Returns ordered ops:
// { type: 'eq' | 'add' | 'del', text }. Runs in a Web Worker for large inputs.

function lcsDiff(aArr, bArr) {
  const n = aArr.length
  const m = bArr.length
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = aArr[i] === bArr[j]
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (aArr[i] === bArr[j]) {
      ops.push({ type: 'eq', text: aArr[i] }); i++; j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', text: aArr[i] }); i++
    } else {
      ops.push({ type: 'add', text: bArr[j] }); j++
    }
  }
  while (i < n) ops.push({ type: 'del', text: aArr[i++] })
  while (j < m) ops.push({ type: 'add', text: bArr[j++] })
  return ops
}

export function diffLines(a, b) {
  return lcsDiff(a.length ? a.split('\n') : [], b.length ? b.split('\n') : [])
}

export function diffWords(a, b) {
  const split = (s) => s.split(/(\s+)/).filter(Boolean)
  return lcsDiff(split(a), split(b))
}

export function summarize(ops) {
  let added = 0
  let removed = 0
  for (const op of ops) {
    if (op.type === 'add') added++
    else if (op.type === 'del') removed++
  }
  return { added, removed }
}
