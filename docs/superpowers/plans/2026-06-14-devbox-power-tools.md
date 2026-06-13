# DevBox Power Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add four algorithm-heavy "power tools" (Text Diff, File Hash, JWT verifier, Cron explainer) to DevBox, backed by a reusable Web Worker harness and a hand-written incremental SHA-256, with a focused Vitest suite, sidebar categories, and a live GitHub Pages deploy.

**Architecture:** Each tool keeps the existing pattern — a pure `logic.js` (the unit under test) plus a thin `.jsx`. Heavy compute (diff, file hashing) runs off the main thread via a generic `useWorker` hook and ES-module workers that import the pure logic. Shared pure utilities live in `src/lib/`.

**Tech Stack:** React + Vite, native browser APIs only for tool logic (Web Crypto, Web Workers, `crypto.subtle.verify`), Vitest as a dev-only dependency. No runtime npm packages.

**Testing note:** Pure logic in `src/lib/` and `src/tools/*/logic.js` is test-driven with Vitest. Workers and `.jsx` components are verified manually in the browser at each phase's end.

---

## File Structure

```
src/
  hooks/useWorker.js              # generic worker harness: run() + progress + cleanup
  workers/diff.worker.js          # off-thread line/word diff
  workers/filehash.worker.js      # streams a File through incremental SHA-256
  lib/sha256.js                   # incremental SHA-256 (createSha256: update/finalize)
  lib/base64url.js                # base64url <-> bytes/string
  tools/diff/{logic.js,Diff.jsx}
  tools/filehash/{logic.js,FileHash.jsx}
  tools/jwt/{logic.js,Jwt.jsx}
  tools/cron/{logic.js,Cron.jsx}
  tools.config.js                 # +4 entries, +category on every entry
  components/Sidebar.jsx          # grouped-by-category rendering
tests/{sha256,diff,cron,jwt}.test.js
```

---

# PHASE A — Worker harness + Text Diff

**Demo:** A Diff tool that diffs two texts live, computed in a Web Worker, with side-by-side/inline views and add/remove counts.

### Task A1: Vitest setup

**Files:** Modify `package.json`.

- [ ] **Step 1: Add Vitest dev dependency and test script**

Run: `npm install -D vitest`

Then ensure `package.json` `scripts` contains:
```json
    "test": "vitest run",
    "test:watch": "vitest"
```

- [ ] **Step 2: Verify the runner works (no tests yet)**

Run: `npm run test`
Expected: Vitest runs and reports "No test files found" (exit is fine) — confirms the runner is installed.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add Vitest for power-tool logic tests"
```

### Task A2: Diff logic (TDD)

**Files:** Create `src/tools/diff/logic.js`, Create `tests/diff.test.js`.

- [ ] **Step 1: Write the failing test**

`tests/diff.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { diffLines, diffWords, summarize } from '../src/tools/diff/logic.js'

describe('diffLines', () => {
  it('marks identical text as all equal', () => {
    const ops = diffLines('a\nb', 'a\nb')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'eq', text: 'b' },
    ])
  })

  it('detects an added line', () => {
    const ops = diffLines('a\nc', 'a\nb\nc')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'add', text: 'b' },
      { type: 'eq', text: 'c' },
    ])
  })

  it('detects a removed line', () => {
    const ops = diffLines('a\nb\nc', 'a\nc')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'eq', text: 'c' },
    ])
  })

  it('summarizes counts', () => {
    const ops = diffLines('a\nb', 'a\nc')
    expect(summarize(ops)).toEqual({ added: 1, removed: 1 })
  })
})

describe('diffWords', () => {
  it('diffs at the word level', () => {
    const ops = diffWords('the quick fox', 'the slow fox')
    const added = ops.filter((o) => o.type === 'add').map((o) => o.text)
    const removed = ops.filter((o) => o.type === 'del').map((o) => o.text)
    expect(added).toContain('slow')
    expect(removed).toContain('quick')
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test`
Expected: FAIL — `logic.js` does not exist / exports undefined.

- [ ] **Step 3: Implement `src/tools/diff/logic.js`**

```js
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
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test`
Expected: PASS (all diff tests green).

- [ ] **Step 5: Commit**

```bash
git add src/tools/diff/logic.js tests/diff.test.js
git commit -m "feat: add LCS line/word diff logic with tests"
```

### Task A3: Worker harness `useWorker`

**Files:** Create `src/hooks/useWorker.js`.

- [ ] **Step 1: Implement `src/hooks/useWorker.js`**

```js
import { useEffect, useRef, useState, useCallback } from 'react'

// Generic harness around an ES-module Web Worker. `createWorker` is a function
// that returns a fresh Worker (so callers control the worker URL). Exposes:
//   run(payload)  -> Promise<result>, supersedes any in-flight run
//   progress      -> latest fraction 0..1 (or null)
//   busy          -> whether a run is in flight
// Stale responses (from superseded runs) are ignored via an incrementing id.
export function useWorker(createWorker) {
  const workerRef = useRef(null)
  const idRef = useRef(0)
  const pendingRef = useRef(null) // { id, resolve, reject }
  const [progress, setProgress] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const worker = createWorker()
    workerRef.current = worker

    worker.onmessage = (e) => {
      const msg = e.data
      const pending = pendingRef.current
      if (!pending || msg.id !== pending.id) return // stale
      if (msg.type === 'progress') {
        setProgress(msg.fraction)
      } else if (msg.type === 'done') {
        setBusy(false); setProgress(null)
        pendingRef.current = null
        pending.resolve(msg.result)
      } else if (msg.type === 'error') {
        setBusy(false); setProgress(null)
        pendingRef.current = null
        pending.reject(new Error(msg.message))
      }
    }

    return () => {
      worker.terminate()
      workerRef.current = null
      pendingRef.current = null
    }
    // createWorker is expected to be stable (module-scope function)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = useCallback((payload) => {
    const worker = workerRef.current
    if (!worker) return Promise.reject(new Error('worker not ready'))
    const id = ++idRef.current
    setBusy(true); setProgress(null)
    return new Promise((resolve, reject) => {
      pendingRef.current = { id, resolve, reject }
      worker.postMessage({ id, payload })
    })
  }, [])

  return { run, progress, busy }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/hooks/useWorker.js
git commit -m "feat: add generic Web Worker harness hook"
```

### Task A4: Diff worker

**Files:** Create `src/workers/diff.worker.js`.

- [ ] **Step 1: Implement `src/workers/diff.worker.js`**

```js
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
```

- [ ] **Step 2: Commit**

```bash
git add src/workers/diff.worker.js
git commit -m "feat: add diff Web Worker"
```

### Task A5: Diff component + register

**Files:** Create `src/tools/diff/Diff.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Implement `src/tools/diff/Diff.jsx`**

```jsx
import { useEffect, useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { useWorker } from '../../hooks/useWorker.js'

const createWorker = () =>
  new Worker(new URL('../../workers/diff.worker.js', import.meta.url), { type: 'module' })

export function Diff() {
  const [a, setA] = usePersistentState('devbox:diff:a', '')
  const [b, setB] = usePersistentState('devbox:diff:b', '')
  const [inline, setInline] = usePersistentState('devbox:diff:inline', false)
  const [result, setResult] = useState({ ops: [], added: 0, removed: 0 })
  const { run } = useWorker(useCallback(createWorker, []))

  useEffect(() => {
    let cancelled = false
    run({ a, b })
      .then((r) => { if (!cancelled) setResult(r) })
      .catch(() => { if (!cancelled) setResult({ ops: [], added: 0, removed: 0 }) })
    return () => { cancelled = true }
  }, [a, b, run])

  const copyValue = result.ops
    .map((o) => (o.type === 'add' ? '+ ' : o.type === 'del' ? '- ' : '  ') + o.text)
    .join('\n')

  return (
    <ToolLayout title="Text Diff" subtitle="Compared off the main thread in a Web Worker" copyValue={copyValue}>
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="badge" style={{ color: 'var(--ok)' }}>+{result.added}</span>
        <span className="badge" style={{ color: 'var(--error)' }}>-{result.removed}</span>
        <label className="row" style={{ gap: 4, marginLeft: 'auto' }}>
          <input type="checkbox" checked={inline} onChange={(e) => setInline(e.target.checked)} />
          inline view
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: inline ? '1fr' : '1fr 1fr', gap: 10 }}>
        <textarea className="field" placeholder="Original…" value={a} onChange={(e) => setA(e.target.value)} spellCheck={false} />
        <textarea className="field" placeholder="Changed…" value={b} onChange={(e) => setB(e.target.value)} spellCheck={false} />
      </div>
      <pre className="output" style={{ marginTop: 12 }}>
        {result.ops.map((op, i) => (
          <div key={i} style={{
            background: op.type === 'add' ? 'rgba(63,185,80,0.15)' : op.type === 'del' ? 'rgba(248,81,73,0.15)' : 'transparent',
            color: op.type === 'add' ? 'var(--ok)' : op.type === 'del' ? 'var(--error)' : 'var(--fg)',
          }}>
            {op.type === 'add' ? '+ ' : op.type === 'del' ? '- ' : '  '}{op.text || ' '}
          </div>
        ))}
      </pre>
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add the import after the existing imports and append the entry (categories arrive in Task D5; for now append plainly):

Add import:
```js
import { Diff } from './tools/diff/Diff.jsx'
```
Append entry to the `tools` array (after `hash`):
```js
  { id: 'diff', name: 'Text Diff', icon: '±', component: Diff },
```

- [ ] **Step 3: Verify in browser**

Run: `npm run dev`. Open the Diff tool. Paste two multi-line texts; confirm added lines show green, removed red, counts update, the inline toggle switches layout, and typing in large blocks stays responsive (work happens in the worker). Confirm inputs persist across refresh.

- [ ] **Step 4: Commit**

```bash
git add src/tools/diff/Diff.jsx src/tools.config.js
git commit -m "feat: add Text Diff tool (worker-backed)"
```

> **STOP. Phase A complete. Wait for go-ahead before Phase B.**

---

# PHASE B — File hash + incremental SHA-256

**Demo:** Drag a file in; a progress bar fills as it streams through a hand-written SHA-256 in a worker; the correct digest appears.

### Task B1: Incremental SHA-256 (TDD)

**Files:** Create `src/lib/sha256.js`, Create `tests/sha256.test.js`.

- [ ] **Step 1: Write the failing test**

`tests/sha256.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { createSha256, sha256Hex } from '../src/lib/sha256.js'

const enc = (s) => new TextEncoder().encode(s)

describe('sha256', () => {
  it('hashes the empty string', () => {
    expect(sha256Hex(enc(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  })

  it('hashes "abc"', () => {
    expect(sha256Hex(enc('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })

  it('matches across multiple update() chunks (block boundary)', () => {
    const full = enc('a'.repeat(200))
    const h = createSha256()
    h.update(full.subarray(0, 50))
    h.update(full.subarray(50, 130))
    h.update(full.subarray(130))
    expect(h.finalize()).toBe(sha256Hex(full))
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test`
Expected: FAIL — `src/lib/sha256.js` missing.

- [ ] **Step 3: Implement `src/lib/sha256.js`**

```js
// Incremental SHA-256, pure JS, no dependencies. Processes 64-byte blocks and
// buffers partial blocks across update() calls, so it can hash a file streamed
// in chunks while reporting progress.

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
])

const rotr = (x, n) => (x >>> n) | (x << (32 - n))

export function createSha256() {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ])
  const w = new Uint32Array(64)
  const buffer = new Uint8Array(64)
  let bufLen = 0
  let length = 0 // total bytes seen

  function processBlock(b, off) {
    for (let i = 0; i < 16; i++) {
      w[i] = (b[off + i * 4] << 24) | (b[off + i * 4 + 1] << 16) | (b[off + i * 4 + 2] << 8) | b[off + i * 4 + 3]
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0
    }
    let a = h[0], b2 = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7]
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)
      const ch = (e & f) ^ (~e & g)
      const t1 = (hh + S1 + ch + K[i] + w[i]) | 0
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)
      const maj = (a & b2) ^ (a & c) ^ (b2 & c)
      const t2 = (S0 + maj) | 0
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0
    }
    h[0] = (h[0] + a) | 0; h[1] = (h[1] + b2) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0
    h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0
  }

  function update(bytes) {
    length += bytes.length
    let off = 0
    if (bufLen > 0) {
      while (bufLen < 64 && off < bytes.length) buffer[bufLen++] = bytes[off++]
      if (bufLen === 64) { processBlock(buffer, 0); bufLen = 0 }
    }
    while (off + 64 <= bytes.length) { processBlock(bytes, off); off += 64 }
    while (off < bytes.length) buffer[bufLen++] = bytes[off++]
  }

  function finalize() {
    const bitLen = length * 8
    const padZeros = ((56 - (bufLen + 1)) % 64 + 64) % 64
    const tailLen = 1 + padZeros + 8
    const tail = new Uint8Array(tailLen)
    tail[0] = 0x80
    const high = Math.floor(bitLen / 4294967296)
    const low = bitLen >>> 0
    const p = tailLen - 8
    tail[p] = (high >>> 24) & 0xff; tail[p + 1] = (high >>> 16) & 0xff
    tail[p + 2] = (high >>> 8) & 0xff; tail[p + 3] = high & 0xff
    tail[p + 4] = (low >>> 24) & 0xff; tail[p + 5] = (low >>> 16) & 0xff
    tail[p + 6] = (low >>> 8) & 0xff; tail[p + 7] = low & 0xff
    const combined = new Uint8Array(bufLen + tailLen)
    combined.set(buffer.subarray(0, bufLen), 0)
    combined.set(tail, bufLen)
    for (let off = 0; off < combined.length; off += 64) processBlock(combined, off)
    let hex = ''
    for (let i = 0; i < 8; i++) hex += (h[i] >>> 0).toString(16).padStart(8, '0')
    return hex
  }

  return { update, finalize }
}

// Convenience one-shot for tests / small inputs.
export function sha256Hex(bytes) {
  const h = createSha256()
  h.update(bytes)
  return h.finalize()
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test`
Expected: PASS (all three sha256 vectors green).

- [ ] **Step 5: Commit**

```bash
git add src/lib/sha256.js tests/sha256.test.js
git commit -m "feat: add incremental SHA-256 with known-vector tests"
```

### Task B2: File-hash worker

**Files:** Create `src/workers/filehash.worker.js`.

- [ ] **Step 1: Implement `src/workers/filehash.worker.js`**

```js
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
```

- [ ] **Step 2: Commit**

```bash
git add src/workers/filehash.worker.js
git commit -m "feat: add streaming file-hash Web Worker"
```

### Task B3: File-hash component + register

**Files:** Create `src/tools/filehash/logic.js`, Create `src/tools/filehash/FileHash.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/filehash/logic.js`** (small pure helper)

```js
// Format a byte count for display, e.g. 1536 -> "1.5 KB".
export function formatBytes(n) {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let i = -1
  do { n /= 1024; i++ } while (n >= 1024 && i < units.length - 1)
  return `${n.toFixed(1)} ${units[i]}`
}
```

- [ ] **Step 2: Create `src/tools/filehash/FileHash.jsx`**

```jsx
import { useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { useWorker } from '../../hooks/useWorker.js'
import { formatBytes } from './logic.js'

const createWorker = () =>
  new Worker(new URL('../../workers/filehash.worker.js', import.meta.url), { type: 'module' })

export function FileHash() {
  const { run, progress, busy } = useWorker(useCallback(createWorker, []))
  const [file, setFile] = useState(null)
  const [hex, setHex] = useState('')
  const [error, setError] = useState('')

  const hashFile = (f) => {
    if (!f) return
    setFile(f); setHex(''); setError('')
    run({ file: f })
      .then((r) => setHex(r.hex))
      .catch((e) => setError(e.message))
  }

  const onDrop = (e) => {
    e.preventDefault()
    if (e.dataTransfer.files[0]) hashFile(e.dataTransfer.files[0])
  }

  return (
    <ToolLayout title="File Hash" subtitle="SHA-256, streamed in chunks through a Web Worker" copyValue={hex}>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        style={{
          border: '2px dashed var(--border)', borderRadius: 12, padding: 28,
          textAlign: 'center', color: 'var(--fg-muted)', cursor: 'pointer',
        }}
        onClick={() => document.getElementById('filehash-input').click()}
      >
        Drag a file here, or click to choose one.
        <input
          id="filehash-input" type="file" style={{ display: 'none' }}
          onChange={(e) => hashFile(e.target.files[0])}
        />
      </div>

      {file && (
        <p className="muted" style={{ marginTop: 12 }}>
          {file.name} · {formatBytes(file.size)}
        </p>
      )}

      {busy && (
        <div style={{ marginTop: 8 }}>
          <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.round((progress || 0) * 100)}%`, background: 'var(--accent)' }} />
          </div>
          <span className="muted">{Math.round((progress || 0) * 100)}%</span>
        </div>
      )}

      {error ? (
        <pre className="output output--error">{error}</pre>
      ) : (
        <pre className="output">{hex || <span className="muted">SHA-256 appears here.</span>}</pre>
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 3: Register in `src/tools.config.js`**

Add import:
```js
import { FileHash } from './tools/filehash/FileHash.jsx'
```
Append entry (after `diff`):
```js
  { id: 'filehash', name: 'File Hash', icon: '⬚', component: FileHash },
```

- [ ] **Step 4: Verify in browser**

Run: `npm run dev`. Open File Hash, drop a large file (tens of MB), watch the progress bar fill, and confirm the SHA-256 matches a reference (e.g. compare with `certutil -hashfile <file> SHA256` on Windows or `sha256sum` elsewhere). Small files hash instantly.

- [ ] **Step 5: Commit**

```bash
git add src/tools/filehash src/tools.config.js
git commit -m "feat: add File Hash tool with streaming progress"
```

> **STOP. Phase B complete. Wait for go-ahead before Phase C.**

---

# PHASE C — JWT decoder + verifier

**Demo:** Paste a JWT → decoded header/payload + claims; paste a secret/public key → real signature verification.

### Task C1: base64url helpers (TDD)

**Files:** Create `src/lib/base64url.js`, Create `tests/jwt.test.js` (starts with base64url cases, extended in C2).

- [ ] **Step 1: Write the failing test**

`tests/jwt.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { base64urlToString } from '../src/lib/base64url.js'

describe('base64url', () => {
  it('decodes base64url without padding', () => {
    // base64url of '{"a":1}' is eyJhIjoxfQ
    expect(base64urlToString('eyJhIjoxfQ')).toBe('{"a":1}')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `src/lib/base64url.js` missing.

- [ ] **Step 3: Implement `src/lib/base64url.js`**

```js
// base64url <-> bytes/string. Restores padding and the standard alphabet, then
// uses native atob.
export function base64urlToBytes(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/')
  while (s.length % 4) s += '='
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

export function base64urlToString(str) {
  return new TextDecoder().decode(base64urlToBytes(str))
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/base64url.js tests/jwt.test.js
git commit -m "feat: add base64url helpers with test"
```

### Task C2: JWT decode logic (TDD)

**Files:** Create `src/tools/jwt/logic.js`, Modify `tests/jwt.test.js`.

- [ ] **Step 1: Add failing tests** — append to `tests/jwt.test.js`:

```js
import { decodeJwt, describeClaims } from '../src/tools/jwt/logic.js'

// header {"alg":"HS256","typ":"JWT"} . payload {"sub":"1","exp":2000000000} . sig
const TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZXhwIjoyMDAwMDAwMDAwfQ.abc'

describe('decodeJwt', () => {
  it('decodes header and payload', () => {
    const r = decodeJwt(TOKEN)
    expect(r.ok).toBe(true)
    expect(r.header.alg).toBe('HS256')
    expect(r.payload.sub).toBe('1')
  })

  it('rejects a malformed token', () => {
    expect(decodeJwt('not-a-jwt').ok).toBe(false)
  })
})

describe('describeClaims', () => {
  it('flags an expired token', () => {
    const past = { exp: 1000 } // 1970-ish
    expect(describeClaims(past, Date.now()).status).toBe('expired')
  })
  it('marks a far-future token valid', () => {
    expect(describeClaims({ exp: 2000000000 }, Date.now()).status).toBe('valid')
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `src/tools/jwt/logic.js` missing.

- [ ] **Step 3: Implement `src/tools/jwt/logic.js`**

```js
import { base64urlToString, base64urlToBytes } from '../../lib/base64url.js'

export function decodeJwt(token) {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return { ok: false, error: 'A JWT has three dot-separated parts.' }
  let header
  let payload
  try { header = JSON.parse(base64urlToString(parts[0])) }
  catch { return { ok: false, error: 'Header is not valid base64url JSON.' } }
  try { payload = JSON.parse(base64urlToString(parts[1])) }
  catch { return { ok: false, error: 'Payload is not valid base64url JSON.' } }
  return { ok: true, header, payload, signature: parts[2], parts }
}

export function describeClaims(payload, now = Date.now()) {
  const nowSec = Math.floor(now / 1000)
  const fmt = (s) => new Date(s * 1000).toISOString()
  const claims = []
  if ('iat' in payload) claims.push({ key: 'iat', label: 'Issued at', value: fmt(payload.iat) })
  if ('nbf' in payload) claims.push({ key: 'nbf', label: 'Not before', value: fmt(payload.nbf) })
  if ('exp' in payload) claims.push({ key: 'exp', label: 'Expires', value: fmt(payload.exp) })
  let status = 'valid'
  if ('exp' in payload && nowSec >= payload.exp) status = 'expired'
  else if ('nbf' in payload && nowSec < payload.nbf) status = 'not-yet-valid'
  return { claims, status }
}

const HMAC_HASH = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }
const RSA_HASH = { RS256: 'SHA-256', RS384: 'SHA-384', RS512: 'SHA-512' }
const EC = { ES256: { hash: 'SHA-256', curve: 'P-256' }, ES384: { hash: 'SHA-384', curve: 'P-384' } }

async function importSpki(pem, algo) {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const bin = atob(b64)
  const der = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return crypto.subtle.importKey('spki', der, algo, false, ['verify'])
}

// Verify a JWT signature with the Web Crypto API. `key` is the HMAC secret
// (HS*) or a PEM-encoded public key (RS*/ES*). JOSE ECDSA signatures are raw
// r||s, which is exactly what crypto.subtle.verify expects — no conversion.
export async function verifyJwt(token, key) {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return { ok: false, error: 'Malformed token.' }
  let header
  try { header = JSON.parse(base64urlToString(parts[0])) }
  catch { return { ok: false, error: 'Bad header.' } }
  const alg = header.alg
  const data = new TextEncoder().encode(parts[0] + '.' + parts[1])
  const sig = base64urlToBytes(parts[2])
  try {
    if (alg in HMAC_HASH) {
      const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key),
        { name: 'HMAC', hash: HMAC_HASH[alg] }, false, ['verify'])
      return { ok: true, valid: await crypto.subtle.verify('HMAC', k, sig, data), alg }
    }
    if (alg in RSA_HASH) {
      const k = await importSpki(key, { name: 'RSASSA-PKCS1-v1_5', hash: RSA_HASH[alg] })
      return { ok: true, valid: await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, sig, data), alg }
    }
    if (alg in EC) {
      const k = await importSpki(key, { name: 'ECDSA', namedCurve: EC[alg].curve })
      return { ok: true, valid: await crypto.subtle.verify({ name: 'ECDSA', hash: EC[alg].hash }, k, sig, data), alg }
    }
    return { ok: false, error: `Unsupported algorithm: ${alg}` }
  } catch (e) {
    return { ok: false, error: 'Verification failed: ' + e.message }
  }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/jwt/logic.js tests/jwt.test.js
git commit -m "feat: add JWT decode + claim logic with tests"
```

### Task C3: JWT component + register

**Files:** Create `src/tools/jwt/Jwt.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/jwt/Jwt.jsx`**

```jsx
import { useEffect, useMemo, useState } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { decodeJwt, describeClaims, verifyJwt } from './logic.js'

export function Jwt() {
  const [token, setToken] = usePersistentState('devbox:jwt:token', '')
  const [key, setKey] = usePersistentState('devbox:jwt:key', '')
  const decoded = useMemo(() => decodeJwt(token), [token])
  const claims = useMemo(
    () => (decoded.ok ? describeClaims(decoded.payload) : null),
    [decoded],
  )
  const [verify, setVerify] = useState(null)

  useEffect(() => {
    let cancelled = false
    if (!token.trim() || !key.trim()) { setVerify(null); return }
    verifyJwt(token, key).then((r) => { if (!cancelled) setVerify(r) })
    return () => { cancelled = true }
  }, [token, key])

  const copyValue = decoded.ok ? JSON.stringify(decoded.payload, null, 2) : ''

  return (
    <ToolLayout title="JWT Decoder" subtitle="Decode + verify signatures via Web Crypto" copyValue={copyValue}>
      <textarea className="field" placeholder="Paste a JWT…" value={token}
        onChange={(e) => setToken(e.target.value)} spellCheck={false} />

      {!decoded.ok ? (
        token.trim() && <pre className="output output--error">{decoded.error}</pre>
      ) : (
        <>
          <div className="row" style={{ margin: '10px 0' }}>
            <span className="badge">{decoded.header.alg}</span>
            {claims && (
              <span className="badge" style={{
                color: claims.status === 'valid' ? 'var(--ok)' : 'var(--error)',
              }}>{claims.status}</span>
            )}
          </div>
          <pre className="output">{`Header:\n${JSON.stringify(decoded.header, null, 2)}\n\nPayload:\n${JSON.stringify(decoded.payload, null, 2)}`}</pre>
          {claims && claims.claims.length > 0 && (
            <pre className="output">{claims.claims.map((c) => `${c.label}: ${c.value}`).join('\n')}</pre>
          )}
          <input className="field" placeholder="HMAC secret, or PEM public key, to verify…"
            value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
          {verify && (
            verify.ok ? (
              <p className="badge" style={{ color: verify.valid ? 'var(--ok)' : 'var(--error)' }}>
                signature {verify.valid ? 'valid ✓' : 'invalid ✗'}
              </p>
            ) : (
              <p className="muted">{verify.error}</p>
            )
          )}
        </>
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`**

Add import:
```js
import { Jwt } from './tools/jwt/Jwt.jsx'
```
Append entry (after `filehash`):
```js
  { id: 'jwt', name: 'JWT Decoder', icon: '🔑', component: Jwt },
```

- [ ] **Step 3: Verify in browser**

Run: `npm run dev`. Paste a JWT from jwt.io; confirm header/payload/claims render and the status badge is correct. For an HS256 token, paste the shared secret → "signature valid ✓"; change a character of the secret → "invalid ✗". Confirm persistence.

- [ ] **Step 4: Commit**

```bash
git add src/tools/jwt/Jwt.jsx src/tools.config.js
git commit -m "feat: add JWT decoder + verifier tool"
```

> **STOP. Phase C complete. Wait for go-ahead before Phase D.**

---

# PHASE D — Cron explainer + sidebar categories

**Demo:** Cron tool explains an expression in English and lists next runs; the sidebar groups all 13 tools under category headers.

### Task D1: Cron logic (TDD)

**Files:** Create `src/tools/cron/logic.js`, Create `tests/cron.test.js`.

- [ ] **Step 1: Write the failing test**

`tests/cron.test.js`:
```js
import { describe, it, expect } from 'vitest'
import { parseCron, describeCron, nextRuns } from '../src/tools/cron/logic.js'

describe('parseCron', () => {
  it('rejects wrong field counts', () => {
    expect(parseCron('* * *').ok).toBe(false)
  })
  it('parses */15 minutes', () => {
    const r = parseCron('*/15 * * * *')
    expect(r.ok).toBe(true)
    expect([...r.model.minute].sort((a, b) => a - b)).toEqual([0, 15, 30, 45])
  })
  it('parses named weekday ranges', () => {
    const r = parseCron('0 9 * * MON-FRI')
    expect(r.ok).toBe(true)
    expect([...r.model.dow].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })
  it('errors on out-of-range values', () => {
    expect(parseCron('99 * * * *').ok).toBe(false)
  })
})

describe('nextRuns', () => {
  it('computes the next run at a fixed time', () => {
    const r = parseCron('30 2 * * *')
    const from = new Date('2026-06-14T00:00:00')
    const runs = nextRuns(r.model, from, 1)
    expect(runs[0].getHours()).toBe(2)
    expect(runs[0].getMinutes()).toBe(30)
  })
})

describe('describeCron', () => {
  it('describes a daily fixed time', () => {
    const r = parseCron('30 2 * * *')
    expect(describeCron(r.model)).toMatch(/02:30/)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run test`
Expected: FAIL — `src/tools/cron/logic.js` missing.

- [ ] **Step 3: Implement `src/tools/cron/logic.js`**

```js
const NAMES = {
  month: { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 },
  dow: { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 },
}
const RANGES = { minute: [0, 59], hour: [0, 23], dom: [1, 31], month: [1, 12], dow: [0, 6] }
const KINDS = ['minute', 'hour', 'dom', 'month', 'dow']
const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function nameToNum(token, kind) {
  if (/^\d+$/.test(token)) return Number(token)
  const t = token.toLowerCase()
  if (kind === 'month' && NAMES.month[t] != null) return NAMES.month[t]
  if (kind === 'dow' && NAMES.dow[t] != null) return NAMES.dow[t]
  return null
}

function parseField(field, kind) {
  const [min, max] = RANGES[kind]
  const set = new Set()
  for (const part of field.split(',')) {
    let step = 1
    let range = part
    if (part.includes('/')) {
      const [r, s] = part.split('/')
      range = r
      step = Number(s)
      if (!Number.isInteger(step) || step < 1) throw new Error(`bad step "${part}"`)
    }
    let lo
    let hi
    if (range === '*') { lo = min; hi = max }
    else if (range.includes('-')) {
      const [a, b] = range.split('-')
      lo = nameToNum(a, kind); hi = nameToNum(b, kind)
    } else { lo = hi = nameToNum(range, kind) }
    if (lo == null || hi == null || lo < min || hi > max || lo > hi) {
      throw new Error(`"${part}" is out of range ${min}-${max}`)
    }
    for (let i = lo; i <= hi; i += step) set.add(i)
  }
  return set
}

export function parseCron(expr) {
  const fields = expr.trim().split(/\s+/)
  if (fields.length !== 5) {
    return { ok: false, error: 'Expected 5 fields: minute hour day-of-month month day-of-week.' }
  }
  const model = {}
  for (let i = 0; i < 5; i++) {
    try { model[KINDS[i]] = parseField(fields[i], KINDS[i]) }
    catch (e) { return { ok: false, error: `Field ${i + 1} (${KINDS[i]}): ${e.message}` } }
  }
  return { ok: true, model }
}

function domDowMatch(model, d) {
  const domFull = model.dom.size === 31
  const dowFull = model.dow.size === 7
  const domMatch = model.dom.has(d.getDate())
  const dowMatch = model.dow.has(d.getDay())
  if (!domFull && !dowFull) return domMatch || dowMatch // cron OR semantics
  return domMatch && dowMatch
}

export function nextRuns(model, from, count) {
  const runs = []
  const d = new Date(from)
  d.setSeconds(0, 0)
  d.setMinutes(d.getMinutes() + 1)
  const limit = 366 * 24 * 60 * 5 // ~5 years of minutes
  let steps = 0
  while (runs.length < count && steps < limit) {
    if (
      model.minute.has(d.getMinutes()) &&
      model.hour.has(d.getHours()) &&
      model.month.has(d.getMonth() + 1) &&
      domDowMatch(model, d)
    ) {
      runs.push(new Date(d))
    }
    d.setMinutes(d.getMinutes() + 1)
    steps++
  }
  return runs
}

const pad = (n) => String(n).padStart(2, '0')

export function describeCron(model) {
  const mins = [...model.minute].sort((a, b) => a - b)
  const hours = [...model.hour].sort((a, b) => a - b)
  const parts = []
  if (model.minute.size === 60 && model.hour.size === 24) {
    parts.push('Every minute')
  } else if (model.minute.size === 1 && model.hour.size === 1) {
    parts.push(`At ${pad(hours[0])}:${pad(mins[0])}`)
  } else if (model.minute.size === 1) {
    parts.push(`At minute ${mins[0]} of ${model.hour.size === 24 ? 'every hour' : `hour(s) ${hours.join(', ')}`}`)
  } else {
    parts.push(`At minute(s) ${mins.join(', ')}${model.hour.size < 24 ? ` of hour(s) ${hours.join(', ')}` : ''}`)
  }
  if (model.dow.size < 7) parts.push(`on ${[...model.dow].sort((a, b) => a - b).map((n) => DOW_NAMES[n]).join(', ')}`)
  if (model.dom.size < 31) parts.push(`on day-of-month ${[...model.dom].sort((a, b) => a - b).join(', ')}`)
  if (model.month.size < 12) parts.push(`in ${[...model.month].sort((a, b) => a - b).map((n) => MONTH_NAMES[n]).join(', ')}`)
  return parts.join(' ') + '.'
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `npm run test`
Expected: PASS (all cron tests green).

- [ ] **Step 5: Commit**

```bash
git add src/tools/cron/logic.js tests/cron.test.js
git commit -m "feat: add cron parser, describer, and next-runs with tests"
```

### Task D2: Cron component + register

**Files:** Create `src/tools/cron/Cron.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/cron/Cron.jsx`**

```jsx
import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { parseCron, describeCron, nextRuns } from './logic.js'

export function Cron() {
  const [expr, setExpr] = usePersistentState('devbox:cron', '*/15 * * * *')
  const result = useMemo(() => {
    const parsed = parseCron(expr)
    if (!parsed.ok) return parsed
    return {
      ok: true,
      description: describeCron(parsed.model),
      runs: nextRuns(parsed.model, new Date(), 5),
    }
  }, [expr])

  const copyValue = result.ok
    ? `${result.description}\n${result.runs.map((r) => r.toString()).join('\n')}`
    : ''

  return (
    <ToolLayout title="Cron Explainer" subtitle="Plain-English schedule + next run times" copyValue={copyValue}>
      <input className="field" placeholder="* * * * *  (minute hour day month weekday)"
        value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} />
      {result.ok ? (
        <>
          <p style={{ fontSize: 18, margin: '14px 0' }}>{result.description}</p>
          <span className="muted">Next runs:</span>
          <pre className="output">
            {result.runs.length
              ? result.runs.map((r) => `${r.toLocaleString()}  ·  ${r.toUTCString()}`).join('\n')
              : 'No upcoming runs in the search window.'}
          </pre>
        </>
      ) : (
        <pre className="output output--error">{result.error}</pre>
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`**

Add import:
```js
import { Cron } from './tools/cron/Cron.jsx'
```
Append entry (after `jwt`):
```js
  { id: 'cron', name: 'Cron Explainer', icon: '⏲', component: Cron },
```

- [ ] **Step 3: Verify in browser**

Run: `npm run dev`. Open Cron; confirm `*/15 * * * *` describes "every 15 min" style text and lists 5 upcoming times; try `0 9 * * MON-FRI`; an invalid expression shows the field error.

- [ ] **Step 4: Commit**

```bash
git add src/tools/cron/Cron.jsx src/tools.config.js
git commit -m "feat: add Cron Explainer tool"
```

### Task D3: Add categories to tool config

**Files:** Modify `src/tools.config.js`.

- [ ] **Step 1: Add a `category` field to every entry.** The full array should read:

```js
export const tools = [
  { id: 'about', name: 'About', icon: 'ℹ', category: 'About', component: About },

  { id: 'json', name: 'JSON Formatter', icon: '{}', category: 'Convert & Format', component: JsonFormatter },
  { id: 'base64', name: 'Base64', icon: '64', category: 'Convert & Format', component: Base64 },
  { id: 'url', name: 'URL Encode', icon: '%', category: 'Convert & Format', component: UrlCodec },
  { id: 'timestamp', name: 'Timestamp', icon: '🕑', category: 'Convert & Format', component: Timestamp },
  { id: 'color', name: 'Color Converter', icon: '🎨', category: 'Convert & Format', component: ColorConverter },
  { id: 'textcase', name: 'Text Case', icon: 'Aa', category: 'Convert & Format', component: TextCase },

  { id: 'regex', name: 'Regex Tester', icon: '.*', category: 'Inspect & Test', component: RegexTester },
  { id: 'jwt', name: 'JWT Decoder', icon: '🔑', category: 'Inspect & Test', component: Jwt },
  { id: 'diff', name: 'Text Diff', icon: '±', category: 'Inspect & Test', component: Diff },
  { id: 'cron', name: 'Cron Explainer', icon: '⏲', category: 'Inspect & Test', component: Cron },

  { id: 'hash', name: 'Hash Generator', icon: '#', category: 'Hash', component: HashGenerator },
  { id: 'filehash', name: 'File Hash', icon: '⬚', category: 'Hash', component: FileHash },
]
```

Keep the single-source-of-truth comment above the array and all imports (About, JsonFormatter, Base64, UrlCodec, RegexTester, Timestamp, ColorConverter, TextCase, HashGenerator, Diff, FileHash, Jwt, Cron). The first matched tool remains the router's default, so `about` first is intentional.

- [ ] **Step 2: Commit**

```bash
git add src/tools.config.js
git commit -m "feat: assign categories to all tools"
```

### Task D4: Grouped sidebar

**Files:** Modify `src/components/Sidebar.jsx`.

- [ ] **Step 1: Replace `src/components/Sidebar.jsx` with a category-grouped version**

```jsx
import { useEffect, useMemo, useRef, useState } from 'react'
import { navigateTo } from '../hooks/useHashRoute.js'

// Preserve first-seen category order from the tools array.
function groupByCategory(tools) {
  const groups = []
  const index = new Map()
  for (const tool of tools) {
    const cat = tool.category || 'Tools'
    if (!index.has(cat)) { index.set(cat, groups.length); groups.push({ category: cat, items: [] }) }
    groups[index.get(cat)].items.push(tool)
  }
  return groups
}

export function Sidebar({ tools, activeId }) {
  const [query, setQuery] = useState('')
  const searchRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q ? tools.filter((t) => t.name.toLowerCase().includes(q)) : tools
    return groupByCategory(filtered)
  }, [tools, query])

  const empty = groups.length === 0

  return (
    <nav className="app__sidebar">
      <input
        ref={searchRef}
        className="sidebar__search"
        placeholder="Search tools…  (Ctrl+K)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {empty ? (
        <p className="sidebar__empty">No tools match “{query}”.</p>
      ) : (
        groups.map((group) => (
          <div key={group.category}>
            <p className="sidebar__group">{group.category}</p>
            <ul className="sidebar__list">
              {group.items.map((tool) => (
                <li key={tool.id}>
                  <button
                    className={'sidebar__item' + (tool.id === activeId ? ' sidebar__item--active' : '')}
                    onClick={() => navigateTo(tool.id)}
                  >
                    <span className="sidebar__icon">{tool.icon}</span>
                    {tool.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </nav>
  )
}
```

- [ ] **Step 2: Add the group-header style** — append to `src/styles/global.css`:

```css
.sidebar__group {
  margin: 12px 12px 2px; font-size: 11px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.04em; color: var(--fg-muted);
}
.sidebar__list { padding-top: 0; }
```

- [ ] **Step 3: Verify in browser**

Run: `npm run dev`. Confirm the sidebar shows category headers (Convert & Format, Inspect & Test, Hash, About) with tools beneath, the active highlight still works, search filters across all categories and hides empty groups, and Ctrl+K still focuses search.

- [ ] **Step 4: Commit**

```bash
git add src/components/Sidebar.jsx src/styles/global.css
git commit -m "feat: group sidebar tools by category"
```

### Task D5: Full test + build gate

- [ ] **Step 1: Run the whole suite**

Run: `npm run test`
Expected: PASS — all suites (sha256, diff, jwt, cron) green.

- [ ] **Step 2: Production build**

Run: `npm run build`
Expected: builds clean; `dist/sw.js` and `dist/manifest.webmanifest` present; the two worker chunks are emitted.

- [ ] **Step 3: Commit (if any fixes were needed)**

```bash
git add -A
git commit -m "test: green suite and clean build for power tools"
```

> **STOP. Phase D complete. Wait for go-ahead before Phase E.**

---

# PHASE E — Ship: deploy live + verify

**Demo:** DevBox live at `https://<user>.github.io/devbox/` with all 13 tools, offline support, and tests passing.

### Task E1: Commit pending work

**Files:** the previously-uncommitted About tool, `useInstallPrompt` hook, and `docs/devlogs/`.

- [ ] **Step 1: Stage and commit the About tool + install hook**

```bash
git add src/tools/about src/hooks/useInstallPrompt.js src/tools.config.js src/styles/global.css
git commit -m "feat: add About page with PWA install button"
```

- [ ] **Step 2: Commit the devlogs**

```bash
git add docs/devlogs
git commit -m "docs: add build-in-public devlogs"
```

- [ ] **Step 3: Confirm clean tree**

Run: `git status`
Expected: nothing to commit, working tree clean.

### Task E2: Deploy to GitHub Pages (manual, by the user)

- [ ] **Step 1: Rename branch and create the repo**

```bash
git branch -m master main
```
Create a GitHub repo named **`devbox`** (so `/devbox/` base matches), then:
```bash
git remote add origin https://github.com/<user>/devbox.git
git push -u origin main
```

- [ ] **Step 2: Enable Pages**

Repo → Settings → Pages → Build and deployment → Source = **GitHub Actions**. Wait for the "Deploy to GitHub Pages" workflow to finish.

- [ ] **Step 3: Verify the deploy succeeded**

Open `https://<user>.github.io/devbox/`. Expected: the app loads.

### Task E3: Live verification + README URL

**Files:** Modify `README.md`.

- [ ] **Step 1: Verify on the live site** — confirm:
  - All 13 tools load and work; deep links (e.g. `#/jwt`, `#/cron`) resolve.
  - Diff and File Hash run without freezing; File Hash progress bar fills.
  - Theme toggle + input persistence work.
  - Reload with DevTools Network = Offline → app still loads (PWA).

- [ ] **Step 2: Put the real URL in `README.md`** — replace the `_coming soon_` line:

```markdown
**Live:** https://<user>.github.io/devbox/
```

Also add the new tools to the README tool table (JWT Decoder, Text Diff, Cron Explainer, File Hash) and a short "Tested with Vitest" note.

- [ ] **Step 3: Commit and push**

```bash
git add README.md
git commit -m "docs: add live URL and power tools to README"
git push
```

> **Project live. Power-tools work complete.**

---

## Self-Review (plan author)

- **Spec coverage:** Worker harness (A3) ✓; Diff logic+worker+UI+tests (A2,A4,A5) ✓; incremental SHA-256 + vectors (B1) ✓; file-hash worker + streaming UI (B2,B3) ✓; base64url (C1) ✓; JWT decode/claims/verify incl. HS/RS/ES via Web Crypto (C2) + UI (C3) ✓; cron parse/describe/next-runs + tests (D1) + UI (D2) ✓; categories on config (D3) + grouped sidebar (D4) ✓; Vitest suite across sha256/diff/jwt/cron (A2,B1,C2,D1) ✓; deploy + verify + README URL, committing About/devlogs first (E1–E3) ✓.
- **Placeholder scan:** No TBD/TODO. Every code step contains complete code; manual-verify steps give concrete inputs and expected results. The only `<user>` placeholders are the GitHub username in deploy commands, which is genuinely user-specific.
- **Type/name consistency:** Worker message protocol `{id, payload}` → `{id, type:'progress'|'done'|'error', ...}` matches between `useWorker`, `diff.worker.js`, and `filehash.worker.js`. Diff result shape `{ops, added, removed}` consistent between worker and `Diff.jsx`. `createSha256().{update,finalize}` and `sha256Hex` consistent between `sha256.js`, its test, and `filehash.worker.js`. `decodeJwt/describeClaims/verifyJwt` signatures consistent between logic, tests, and `Jwt.jsx`. `parseCron/describeCron/nextRuns` consistent across logic, tests, and `Cron.jsx`. Tool config `{id,name,icon,category,component}` consistent with the grouped `Sidebar.jsx`.
- **Tests-in-scope adaptation:** pure logic is TDD (red→green→commit); workers/components/UI are manually verified per the spec.
```
