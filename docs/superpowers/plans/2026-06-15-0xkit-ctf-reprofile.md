# 0xKit CTF Reprofile Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reprofile DevBox into **0xKit**, an offline CTF field kit, centered on a bytes-first chainable operation pipeline with a scoring-based "Magic" auto-detector, plus standalone crypto/forensics tools.

**Architecture:** A registry of pure operations (`run(bytes, params) -> bytes | Promise<bytes>`) over a canonical `Uint8Array` type. A `runPipeline` engine threads bytes through an ordered recipe (async to support `DecompressionStream`). A `magic` detector tries decode operations and scores outputs. Heavy work runs in a Web Worker via the existing `useWorker` harness. Standalone tools reuse the same logic. The generic dev tools (json/color/cron, and textcase) are removed.

**Tech Stack:** React 18 + Vite, plain CSS, native browser APIs (`atob`/`btoa`, `TextEncoder`/`TextDecoder`, `DecompressionStream`, `crypto.subtle`), hand-rolled MD5/SHA-1/SHA-256, Vitest, vite-plugin-pwa.

**Conventions to follow (existing codebase):**
- Pure logic in `logic.js` / `lib/*.js`; thin `.jsx` components.
- Worker message protocol (do not change): main→worker `{ id, payload }`; worker→main `{ id, type: 'progress', fraction }`, `{ id, type: 'done', result }`, `{ id, type: 'error', message }`.
- `useWorker(createWorker)` returns `{ run, progress, busy }`; `run(payload)` returns a Promise and supersedes prior runs (catch ignores `e.superseded`).
- Components use `ToolLayout`, `usePersistentState('devbox:<id>', '')`, CSS classes `field`/`output`/`output--error`/`badge`/`row`/`muted`/`btn`.
- **Do NOT touch `src/tools/regex/logic.js`** — it has uncommitted user changes.
- Existing `src/lib/sha256.js` exports `createSha256()` and `sha256Hex(bytes)`.

---

# PHASE 1 — Operation registry + pipeline engine (core, no UI)

**Demo:** `npm run test` green, proving the whole operation library + engine work headlessly.

### Task 1.1: Byte helpers (TDD)

**Files:** Create `src/lib/bytes.js`, Create `tests/bytes.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/bytes.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { toBytes, bytesToText, bytesToHex, hexToBytes, printableRatio } from '../src/lib/bytes.js'

describe('bytes', () => {
  it('round-trips text', () => {
    expect(bytesToText(toBytes('héllo'))).toBe('héllo')
  })
  it('passes through Uint8Array unchanged', () => {
    const u = new Uint8Array([1, 2, 3])
    expect(toBytes(u)).toBe(u)
  })
  it('hex round-trips', () => {
    expect(bytesToHex(new Uint8Array([0, 255, 16]))).toBe('00ff10')
    expect([...hexToBytes('00ff10')]).toEqual([0, 255, 16])
  })
  it('ignores whitespace in hex and rejects bad input', () => {
    expect([...hexToBytes('00 ff 10')]).toEqual([0, 255, 16])
    expect(() => hexToBytes('zz')).toThrow()
    expect(() => hexToBytes('abc')).toThrow()
  })
  it('computes printable ratio', () => {
    expect(printableRatio(toBytes('abc'))).toBe(1)
    expect(printableRatio(new Uint8Array([0, 1, 2]))).toBe(0)
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL (`src/lib/bytes.js` missing).

- [ ] **Step 3: Implement `src/lib/bytes.js`**

```js
// Canonical byte helpers for the operation pipeline. The pipeline's interchange
// type is Uint8Array; these convert to/from text and hex and measure output.
const _enc = new TextEncoder()

export function toBytes(input) {
  if (input instanceof Uint8Array) return input
  return _enc.encode(String(input))
}

export function bytesToText(bytes) {
  return new TextDecoder().decode(bytes)
}

export function bytesToHex(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0')
  return s
}

export function hexToBytes(str) {
  const clean = str.replace(/\s+/g, '')
  if (clean.length % 2) throw new Error('hex length must be even')
  if (/[^0-9a-fA-F]/.test(clean)) throw new Error('invalid hex digit')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

// Fraction of bytes that are printable ASCII or common whitespace (tab/LF/CR).
export function printableRatio(bytes) {
  if (!bytes.length) return 0
  let p = 0
  for (const b of bytes) if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126)) p++
  return p / bytes.length
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/bytes.js tests/bytes.test.js
git commit -m "feat: add canonical byte helpers with tests"
```

### Task 1.2: Hand-rolled MD5 (TDD)

**Files:** Create `src/lib/md5.js`, Create `tests/md5.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/md5.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { md5 } from '../src/lib/md5.js'

const enc = (s) => new TextEncoder().encode(s)

describe('md5', () => {
  it('hashes the empty string', () => {
    expect(md5(enc(''))).toBe('d41d8cd98f00b204e9800998ecf8427e')
  })
  it('hashes "abc"', () => {
    expect(md5(enc('abc'))).toBe('900150983cd24fb0d6963f7d28e17f72')
  })
  it('hashes a longer message spanning blocks', () => {
    expect(md5(enc('The quick brown fox jumps over the lazy dog')))
      .toBe('9e107d9d372bb6826bd81d3542a419d6')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/md5.js`**

```js
// Hand-rolled MD5 (RFC 1321). Input Uint8Array, output lowercase hex. No deps.
const S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
]
const K = new Int32Array(64)
for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0

const rotl = (x, c) => (x << c) | (x >>> (32 - c))

export function md5(bytes) {
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476
  const ml = bytes.length
  const withOne = ml + 1
  const padLen = (56 - (withOne % 64) + 64) % 64
  const total = withOne + padLen + 8
  const msg = new Uint8Array(total)
  msg.set(bytes)
  msg[ml] = 0x80
  const bitLen = ml * 8
  const lo = bitLen >>> 0
  const hi = Math.floor(bitLen / 4294967296) >>> 0
  msg[total - 8] = lo & 0xff; msg[total - 7] = (lo >>> 8) & 0xff
  msg[total - 6] = (lo >>> 16) & 0xff; msg[total - 5] = (lo >>> 24) & 0xff
  msg[total - 4] = hi & 0xff; msg[total - 3] = (hi >>> 8) & 0xff
  msg[total - 2] = (hi >>> 16) & 0xff; msg[total - 1] = (hi >>> 24) & 0xff

  const M = new Int32Array(16)
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) {
      M[i] = msg[off + i * 4] | (msg[off + i * 4 + 1] << 8) |
             (msg[off + i * 4 + 2] << 16) | (msg[off + i * 4 + 3] << 24)
    }
    let A = a0, B = b0, C = c0, D = d0
    for (let i = 0; i < 64; i++) {
      let F, g
      if (i < 16) { F = (B & C) | (~B & D); g = i }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16 }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16 }
      else { F = C ^ (B | ~D); g = (7 * i) % 16 }
      F = (F + A + K[i] + M[g]) | 0
      A = D; D = C; C = B
      B = (B + rotl(F, S[i])) | 0
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0
  }

  const word = (n) => {
    let h = ''
    for (let i = 0; i < 4; i++) h += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
    return h
  }
  return word(a0) + word(b0) + word(c0) + word(d0)
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/md5.js tests/md5.test.js
git commit -m "feat: add hand-rolled MD5 with known vectors"
```

### Task 1.3: Hand-rolled SHA-1 (TDD)

**Files:** Create `src/lib/sha1.js`, Create `tests/sha1.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/sha1.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { sha1 } from '../src/lib/sha1.js'

const enc = (s) => new TextEncoder().encode(s)

describe('sha1', () => {
  it('hashes the empty string', () => {
    expect(sha1(enc(''))).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709')
  })
  it('hashes "abc"', () => {
    expect(sha1(enc('abc'))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/sha1.js`**

```js
// Hand-rolled SHA-1 (RFC 3174). Input Uint8Array, output lowercase hex. No deps.
const rotl = (x, c) => (x << c) | (x >>> (32 - c))

export function sha1(bytes) {
  let h0 = 0x67452301, h1 = 0xefcdab89 | 0, h2 = 0x98badcfe | 0,
      h3 = 0x10325476, h4 = 0xc3d2e1f0 | 0
  const ml = bytes.length
  const withOne = ml + 1
  const padLen = (56 - (withOne % 64) + 64) % 64
  const total = withOne + padLen + 8
  const msg = new Uint8Array(total)
  msg.set(bytes)
  msg[ml] = 0x80
  const bitLen = ml * 8
  const hi = Math.floor(bitLen / 4294967296) >>> 0
  const lo = bitLen >>> 0
  msg[total - 8] = (hi >>> 24) & 0xff; msg[total - 7] = (hi >>> 16) & 0xff
  msg[total - 6] = (hi >>> 8) & 0xff; msg[total - 5] = hi & 0xff
  msg[total - 4] = (lo >>> 24) & 0xff; msg[total - 3] = (lo >>> 16) & 0xff
  msg[total - 2] = (lo >>> 8) & 0xff; msg[total - 1] = lo & 0xff

  const w = new Int32Array(80)
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) |
             (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]
    }
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1)
    let a = h0, b = h1, c = h2, d = h3, e = h4
    for (let i = 0; i < 80; i++) {
      let f, k
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999 }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1 }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc | 0 }
      else { f = b ^ c ^ d; k = 0xca62c1d6 | 0 }
      const t = (rotl(a, 5) + f + e + k + w[i]) | 0
      e = d; d = c; c = rotl(b, 30); b = a; a = t
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0
  }
  const word = (n) => (n >>> 0).toString(16).padStart(8, '0')
  return word(h0) + word(h1) + word(h2) + word(h3) + word(h4)
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sha1.js tests/sha1.test.js
git commit -m "feat: add hand-rolled SHA-1 with known vectors"
```

### Task 1.4: Encoding operations (TDD)

**Files:** Create `src/lib/operations/encoding.js`, Create `tests/encoding.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/encoding.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { encodingOps } from '../src/lib/operations/encoding.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const byId = Object.fromEntries(encodingOps.map((o) => [o.id, o]))
const run = (id, input, params = {}) => byId[id].run(toBytes(input), params)
const text = (id, input, params) => bytesToText(run(id, input, params))

describe('encoding ops', () => {
  it('base64 round-trips', () => {
    expect(text('to-base64', 'hello')).toBe('aGVsbG8=')
    expect(text('from-base64', 'aGVsbG8=')).toBe('hello')
  })
  it('hex round-trips', () => {
    expect(text('to-hex', 'AB')).toBe('4142')
    expect(text('from-hex', '4142')).toBe('AB')
  })
  it('binary round-trips', () => {
    expect(text('to-binary', 'A')).toBe('01000001')
    expect(text('from-binary', '01000001')).toBe('A')
  })
  it('decimal round-trips', () => {
    expect(text('to-decimal', 'AB')).toBe('65 66')
    expect(text('from-decimal', '65 66')).toBe('AB')
  })
  it('base32 round-trips', () => {
    expect(text('to-base32', 'foobar')).toBe('MZXW6YTBOI======')
    expect(text('from-base32', 'MZXW6YTBOI======')).toBe('foobar')
  })
  it('base58 round-trips', () => {
    const enc = text('to-base58', 'hello')
    expect(text('from-base58', enc)).toBe('hello')
  })
  it('ascii85 round-trips', () => {
    const enc = text('to-ascii85', 'hello world')
    expect(text('from-ascii85', enc)).toBe('hello world')
  })
  it('url encodes/decodes', () => {
    expect(text('url-encode', 'a b&c')).toBe('a%20b%26c')
    expect(text('url-decode', 'a%20b%26c')).toBe('a b&c')
  })
  it('morse round-trips letters', () => {
    expect(text('to-morse', 'SOS')).toBe('... --- ...')
    expect(text('from-morse', '... --- ...')).toBe('SOS')
  })
  it('rot47 is self-inverse', () => {
    const once = text('rot47', 'Hello!')
    expect(text('rot47', once)).toBe('Hello!')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/operations/encoding.js`**

```js
import { toBytes, bytesToText, bytesToHex, hexToBytes } from '../bytes.js'

// Helpers that take/return Uint8Array. Text-oriented codecs decode/encode at the
// boundary; binary-safe codecs (base64/hex/base32/base58/ascii85) work on bytes.

function toBase64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}
function fromBase64(str) {
  const bin = atob(str.replace(/\s+/g, ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function toBase32(bytes) {
  let bits = 0, value = 0, out = ''
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  while (out.length % 8) out += '='
  return out
}
function fromBase32(str) {
  const clean = str.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase()
  let bits = 0, value = 0
  const out = []
  for (const ch of clean) {
    const idx = B32.indexOf(ch)
    if (idx === -1) throw new Error('invalid base32 char')
    value = (value << 5) | idx; bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8 }
  }
  return new Uint8Array(out)
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function toBase58(bytes) {
  if (bytes.length === 0) return ''
  const digits = [0]
  for (const b of bytes) {
    let carry = b
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8
      digits[i] = carry % 58
      carry = (carry / 58) | 0
    }
    while (carry) { digits.push(carry % 58); carry = (carry / 58) | 0 }
  }
  let out = ''
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) out += '1'
  for (let i = digits.length - 1; i >= 0; i--) out += B58[digits[i]]
  return out
}
function fromBase58(str) {
  const s = str.trim()
  if (!s) return new Uint8Array(0)
  const bytes = [0]
  for (const ch of s) {
    const val = B58.indexOf(ch)
    if (val === -1) throw new Error('invalid base58 char')
    let carry = val
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 0xff
      carry >>= 8
    }
    while (carry) { bytes.push(carry & 0xff); carry >>= 8 }
  }
  for (let i = 0; i < s.length && s[i] === '1'; i++) bytes.push(0)
  return new Uint8Array(bytes.reverse())
}

function toAscii85(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 4) {
    const n = Math.min(4, bytes.length - i)
    let num = 0
    for (let j = 0; j < 4; j++) num = num * 256 + (bytes[i + j] || 0)
    const group = [0, 0, 0, 0, 0]
    for (let j = 4; j >= 0; j--) { group[j] = num % 85; num = Math.floor(num / 85) }
    for (let j = 0; j < n + 1; j++) out += String.fromCharCode(group[j] + 33)
  }
  return out
}
function fromAscii85(str) {
  let s = str.replace(/\s+/g, '')
  if (s.startsWith('<~')) s = s.slice(2)
  if (s.endsWith('~>')) s = s.slice(0, -2)
  const out = []
  let i = 0
  while (i < s.length) {
    if (s[i] === 'z') { out.push(0, 0, 0, 0); i++; continue }
    const group = []
    let j = 0
    for (; j < 5 && i < s.length; j++, i++) group.push(s.charCodeAt(i) - 33)
    const pad = 5 - j
    for (let k = 0; k < pad; k++) group.push(84)
    let num = 0
    for (let k = 0; k < 5; k++) num = num * 85 + group[k]
    const b = [(num / 16777216) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff]
    for (let k = 0; k < 4 - pad; k++) out.push(b[k])
  }
  return new Uint8Array(out)
}

function toBinary(bytes) {
  return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' ')
}
function fromBinary(str) {
  const groups = str.trim().split(/\s+/).filter(Boolean)
  return new Uint8Array(groups.map((g) => {
    const n = parseInt(g, 2)
    if (Number.isNaN(n)) throw new Error('invalid binary group')
    return n & 0xff
  }))
}
function toDecimal(bytes) { return Array.from(bytes).join(' ') }
function fromDecimal(str) {
  const groups = str.trim().split(/\s+/).filter(Boolean)
  return new Uint8Array(groups.map((g) => {
    const n = parseInt(g, 10)
    if (Number.isNaN(n)) throw new Error('invalid decimal group')
    return n & 0xff
  }))
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
}
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
function toMorse(text) {
  return text.toUpperCase().split('').map((ch) => (ch === ' ' ? '/' : MORSE[ch] || '')).filter(Boolean).join(' ')
}
function fromMorse(code) {
  return code.trim().split(/\s+/).map((tok) => (tok === '/' ? ' ' : UNMORSE[tok] || '')).join('')
}

function rot47(bytes) {
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    out[i] = c >= 33 && c <= 126 ? 33 + ((c - 33 + 47) % 94) : c
  }
  return out
}

// Each op: run(bytes, params) -> Uint8Array. Encoders return the bytes of their
// text form so output/next-op sees the encoded string.
export const encodingOps = [
  { id: 'to-base64', name: 'To Base64', category: 'Encoding', params: [], run: (b) => toBytes(toBase64(b)) },
  { id: 'from-base64', name: 'From Base64', category: 'Encoding', params: [], run: (b) => fromBase64(bytesToText(b)) },
  { id: 'to-hex', name: 'To Hex', category: 'Encoding', params: [], run: (b) => toBytes(bytesToHex(b)) },
  { id: 'from-hex', name: 'From Hex', category: 'Encoding', params: [], run: (b) => hexToBytes(bytesToText(b)) },
  { id: 'to-binary', name: 'To Binary', category: 'Encoding', params: [], run: (b) => toBytes(toBinary(b)) },
  { id: 'from-binary', name: 'From Binary', category: 'Encoding', params: [], run: (b) => fromBinary(bytesToText(b)) },
  { id: 'to-decimal', name: 'To Decimal', category: 'Encoding', params: [], run: (b) => toBytes(toDecimal(b)) },
  { id: 'from-decimal', name: 'From Decimal', category: 'Encoding', params: [], run: (b) => fromDecimal(bytesToText(b)) },
  { id: 'to-base32', name: 'To Base32', category: 'Encoding', params: [], run: (b) => toBytes(toBase32(b)) },
  { id: 'from-base32', name: 'From Base32', category: 'Encoding', params: [], run: (b) => fromBase32(bytesToText(b)) },
  { id: 'to-base58', name: 'To Base58', category: 'Encoding', params: [], run: (b) => toBytes(toBase58(b)) },
  { id: 'from-base58', name: 'From Base58', category: 'Encoding', params: [], run: (b) => fromBase58(bytesToText(b)) },
  { id: 'to-ascii85', name: 'To ASCII85', category: 'Encoding', params: [], run: (b) => toBytes(toAscii85(b)) },
  { id: 'from-ascii85', name: 'From ASCII85', category: 'Encoding', params: [], run: (b) => fromAscii85(bytesToText(b)) },
  { id: 'url-encode', name: 'URL Encode', category: 'Encoding', params: [], run: (b) => toBytes(encodeURIComponent(bytesToText(b))) },
  { id: 'url-decode', name: 'URL Decode', category: 'Encoding', params: [], run: (b) => toBytes(decodeURIComponent(bytesToText(b))) },
  { id: 'to-morse', name: 'To Morse', category: 'Encoding', params: [], run: (b) => toBytes(toMorse(bytesToText(b))) },
  { id: 'from-morse', name: 'From Morse', category: 'Encoding', params: [], run: (b) => toBytes(fromMorse(bytesToText(b))) },
  { id: 'rot47', name: 'ROT47', category: 'Encoding', params: [], run: (b) => rot47(b) },
]
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/operations/encoding.js tests/encoding.test.js
git commit -m "feat: add encoding operations with round-trip tests"
```

### Task 1.5: Crypto operations (TDD)

**Files:** Create `src/lib/operations/crypto.js`, Create `tests/cryptoops.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/cryptoops.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { cryptoOps } from '../src/lib/operations/crypto.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const byId = Object.fromEntries(cryptoOps.map((o) => [o.id, o]))
const text = (id, input, params = {}) => bytesToText(byId[id].run(toBytes(input), params))

describe('crypto ops', () => {
  it('xor with a repeating key is self-inverse', () => {
    const once = text('xor', 'secret', { key: 'k', format: 'utf8' })
    expect(text('xor', once, { key: 'k', format: 'utf8' })).toBe('secret')
  })
  it('xor accepts a hex key', () => {
    expect(text('xor', 'A', { key: '00', format: 'hex' })).toBe('A')
  })
  it('rot-n shifts letters and wraps', () => {
    expect(text('rot-n', 'abc', { n: 1 })).toBe('bcd')
    expect(text('rot-n', 'xyz', { n: 3 })).toBe('abc')
  })
  it('rot-n 13 is ROT13 and self-inverse', () => {
    expect(text('rot-n', text('rot-n', 'Hello', { n: 13 }), { n: 13 })).toBe('Hello')
  })
  it('atbash maps a->z', () => {
    expect(text('atbash', 'abc')).toBe('zyx')
  })
  it('vigenere encrypt/decrypt round-trips', () => {
    const ct = text('vigenere', 'ATTACKATDAWN', { key: 'LEMON', mode: 'encrypt' })
    expect(ct).toBe('LXFOPVEFRNHR')
    expect(text('vigenere', ct, { key: 'LEMON', mode: 'decrypt' })).toBe('ATTACKATDAWN')
  })
  it('rail fence round-trips', () => {
    const ct = text('railfence', 'WEAREDISCOVEREDFLEEATONCE', { rails: 3, mode: 'encrypt' })
    expect(text('railfence', ct, { rails: 3, mode: 'decrypt' })).toBe('WEAREDISCOVEREDFLEEATONCE')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/operations/crypto.js`**

```js
import { toBytes, bytesToText, hexToBytes } from '../bytes.js'

function parseKey(key, format) {
  if (format === 'hex') return hexToBytes(key)
  return toBytes(key)
}

function xor(bytes, { key = '', format = 'utf8' }) {
  const k = parseKey(key, format)
  if (!k.length) return bytes
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ k[i % k.length]
  return out
}

function rotN(bytes, { n = 13 }) {
  const shift = ((Number(n) % 26) + 26) % 26
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    if (c >= 65 && c <= 90) out[i] = 65 + ((c - 65 + shift) % 26)
    else if (c >= 97 && c <= 122) out[i] = 97 + ((c - 97 + shift) % 26)
    else out[i] = c
  }
  return out
}

function atbash(bytes) {
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    if (c >= 65 && c <= 90) out[i] = 90 - (c - 65)
    else if (c >= 97 && c <= 122) out[i] = 122 - (c - 97)
    else out[i] = c
  }
  return out
}

export function vigenereText(text, key, decrypt) {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '')
  if (!k) return text
  let out = '', ki = 0
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    const isUpper = code >= 65 && code <= 90
    const isLower = code >= 97 && code <= 122
    if (isUpper || isLower) {
      const base = isUpper ? 65 : 97
      let shift = k.charCodeAt(ki % k.length) - 65
      if (decrypt) shift = -shift
      out += String.fromCharCode(base + ((((code - base + shift) % 26) + 26) % 26))
      ki++
    } else out += ch
  }
  return out
}

function railfenceText(text, rails, decrypt) {
  rails = Number(rails)
  if (rails < 2) return text
  // Build the zig-zag rail index for each position.
  const pattern = []
  let r = 0, dir = 1
  for (let i = 0; i < text.length; i++) {
    pattern.push(r)
    if (r === 0) dir = 1
    else if (r === rails - 1) dir = -1
    r += dir
  }
  if (!decrypt) {
    let out = ''
    for (let rr = 0; rr < rails; rr++)
      for (let i = 0; i < text.length; i++) if (pattern[i] === rr) out += text[i]
    return out
  }
  // Decrypt: place chars back along the rails in pattern order.
  const idx = [...pattern.keys()].sort((a, b) => pattern[a] - pattern[b] || a - b)
  const out = new Array(text.length)
  for (let i = 0; i < text.length; i++) out[idx[i]] = text[i]
  return out.join('')
}

export const cryptoOps = [
  {
    id: 'xor', name: 'XOR', category: 'Crypto',
    params: [
      { name: 'key', type: 'string', default: '' },
      { name: 'format', type: 'select', options: ['utf8', 'hex'], default: 'utf8' },
    ],
    run: (b, p) => xor(b, p),
  },
  {
    id: 'rot-n', name: 'ROT-N (Caesar)', category: 'Crypto',
    params: [{ name: 'n', type: 'number', default: 13 }],
    run: (b, p) => rotN(b, p),
  },
  { id: 'atbash', name: 'Atbash', category: 'Crypto', params: [], run: (b) => atbash(b) },
  {
    id: 'vigenere', name: 'Vigenère', category: 'Crypto',
    params: [
      { name: 'key', type: 'string', default: 'KEY' },
      { name: 'mode', type: 'select', options: ['encrypt', 'decrypt'], default: 'decrypt' },
    ],
    run: (b, p) => toBytes(vigenereText(bytesToText(b), p.key || '', p.mode === 'decrypt')),
  },
  {
    id: 'railfence', name: 'Rail Fence', category: 'Crypto',
    params: [
      { name: 'rails', type: 'number', default: 3 },
      { name: 'mode', type: 'select', options: ['encrypt', 'decrypt'], default: 'decrypt' },
    ],
    run: (b, p) => toBytes(railfenceText(bytesToText(b), p.rails ?? 3, p.mode === 'decrypt')),
  },
]
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/operations/crypto.js tests/cryptoops.test.js
git commit -m "feat: add classical crypto operations with tests"
```

### Task 1.6: Compression operations (async, TDD)

**Files:** Create `src/lib/operations/compression.js`, Create `tests/compression.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/compression.test.js`:

```js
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
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/operations/compression.js`**

```js
// Inflate via the native DecompressionStream (gzip / zlib / raw deflate). run()
// is async; the pipeline engine awaits operation results.
async function inflate(bytes, format) {
  const ds = new DecompressionStream(format)
  const stream = new Response(bytes).body.pipeThrough(ds)
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

export const compressionOps = [
  { id: 'gunzip', name: 'Gunzip', category: 'Compression', params: [], run: (b) => inflate(b, 'gzip') },
  { id: 'inflate-zlib', name: 'Inflate (zlib)', category: 'Compression', params: [], run: (b) => inflate(b, 'deflate') },
  { id: 'inflate-raw', name: 'Inflate (raw)', category: 'Compression', params: [], run: (b) => inflate(b, 'deflate-raw') },
]
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/operations/compression.js tests/compression.test.js
git commit -m "feat: add inflate operations via DecompressionStream"
```

### Task 1.7: Hashing + utility operations (TDD)

**Files:** Create `src/lib/operations/hashing.js`, Create `src/lib/operations/utility.js`, Create `tests/hashingops.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/hashingops.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { hashingOps } from '../src/lib/operations/hashing.js'
import { utilityOps } from '../src/lib/operations/utility.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const hashById = Object.fromEntries(hashingOps.map((o) => [o.id, o]))
const utilById = Object.fromEntries(utilityOps.map((o) => [o.id, o]))

describe('hashing ops', () => {
  it('md5 of "abc"', () => {
    expect(bytesToText(hashById['md5'].run(toBytes('abc'), {}))).toBe('900150983cd24fb0d6963f7d28e17f72')
  })
  it('sha1 of "abc"', () => {
    expect(bytesToText(hashById['sha1'].run(toBytes('abc'), {}))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
  })
  it('sha256 of "abc"', () => {
    expect(bytesToText(hashById['sha256'].run(toBytes('abc'), {})))
      .toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('utility ops', () => {
  it('reverses bytes', () => {
    expect(bytesToText(utilById['reverse'].run(toBytes('abc'), {}))).toBe('cba')
  })
  it('uppercases / lowercases', () => {
    expect(bytesToText(utilById['to-upper'].run(toBytes('aBc'), {}))).toBe('ABC')
    expect(bytesToText(utilById['to-lower'].run(toBytes('aBc'), {}))).toBe('abc')
  })
  it('find/replace', () => {
    expect(bytesToText(utilById['find-replace'].run(toBytes('a-b-c'), { find: '-', replace: '_' }))).toBe('a_b_c')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/operations/hashing.js`**

```js
import { toBytes, bytesToText } from '../bytes.js'
import { md5 } from '../md5.js'
import { sha1 } from '../sha1.js'
import { sha256Hex } from '../sha256.js'

export const hashingOps = [
  { id: 'md5', name: 'MD5', category: 'Hashing', params: [], run: (b) => toBytes(md5(b)) },
  { id: 'sha1', name: 'SHA-1', category: 'Hashing', params: [], run: (b) => toBytes(sha1(b)) },
  { id: 'sha256', name: 'SHA-256', category: 'Hashing', params: [], run: (b) => toBytes(sha256Hex(b)) },
]
```

- [ ] **Step 4: Implement `src/lib/operations/utility.js`**

```js
import { toBytes, bytesToText } from '../bytes.js'

export const utilityOps = [
  {
    id: 'reverse', name: 'Reverse Bytes', category: 'Utility', params: [],
    run: (b) => { const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b[b.length - 1 - i]; return o },
  },
  { id: 'to-upper', name: 'To Uppercase', category: 'Utility', params: [], run: (b) => toBytes(bytesToText(b).toUpperCase()) },
  { id: 'to-lower', name: 'To Lowercase', category: 'Utility', params: [], run: (b) => toBytes(bytesToText(b).toLowerCase()) },
  {
    id: 'find-replace', name: 'Find / Replace', category: 'Utility',
    params: [{ name: 'find', type: 'string', default: '' }, { name: 'replace', type: 'string', default: '' }],
    run: (b, p) => toBytes(p.find ? bytesToText(b).split(p.find).join(p.replace ?? '') : bytesToText(b)),
  },
]
```

- [ ] **Step 5: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/operations/hashing.js src/lib/operations/utility.js tests/hashingops.test.js
git commit -m "feat: add hashing and utility operations with tests"
```

### Task 1.8: Operation registry + pipeline engine (TDD)

**Files:** Create `src/lib/operations/index.js`, Create `src/lib/pipeline.js`, Create `tests/pipeline.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/pipeline.test.js`:

```js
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
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/operations/index.js`**

```js
import { encodingOps } from './encoding.js'
import { cryptoOps } from './crypto.js'
import { compressionOps } from './compression.js'
import { hashingOps } from './hashing.js'
import { utilityOps } from './utility.js'

export const operations = [
  ...encodingOps, ...cryptoOps, ...compressionOps, ...hashingOps, ...utilityOps,
]

export const opById = Object.fromEntries(operations.map((o) => [o.id, o]))
```

- [ ] **Step 4: Implement `src/lib/pipeline.js`**

```js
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
```

- [ ] **Step 5: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 6: Commit**

```bash
git add src/lib/operations/index.js src/lib/pipeline.js tests/pipeline.test.js
git commit -m "feat: add operation registry and pipeline engine with tests"
```

### Task 1.9: Phase gate

- [ ] **Step 1:** Run `npm run test` → all suites green (bytes, md5, sha1, encoding, cryptoops, compression, hashingops, pipeline + existing sha256/diff/jwt/cron).
- [ ] **Step 2:** Run `npm run build` → clean (no UI added yet, but registry/engine must compile).

> **STOP. Phase 1 complete. Wait for go-ahead before Phase 2.**

---

# PHASE 2 — Pipeline UI + worker

**Demo:** Build a base64→hex→XOR recipe in the browser; watch live output off-thread with a text/hex toggle.

### Task 2.1: Pipeline worker

**Files:** Create `src/workers/pipeline.worker.js`.

- [ ] **Step 1: Implement `src/workers/pipeline.worker.js`**

```js
import { runPipeline } from '../lib/pipeline.js'
import { toBytes, bytesToText, bytesToHex, printableRatio } from '../lib/bytes.js'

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
    } else {
      self.postMessage({ id, type: 'error', message: `unknown payload kind: ${payload.kind}` })
    }
  } catch (err) {
    self.postMessage({ id, type: 'error', message: err.message })
  }
}
```

- [ ] **Step 2: Commit**

```bash
git add src/workers/pipeline.worker.js
git commit -m "feat: add pipeline Web Worker (run)"
```

### Task 2.2: Pipeline component + register + styles

**Files:** Create `src/tools/pipeline/Pipeline.jsx`, Modify `src/tools.config.js`, Modify `src/styles/global.css`.

- [ ] **Step 1: Create `src/tools/pipeline/Pipeline.jsx`**

```jsx
import { useEffect, useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { useWorker } from '../../hooks/useWorker.js'
import { operations } from '../../lib/operations/index.js'

const createWorker = () =>
  new Worker(new URL('../../workers/pipeline.worker.js', import.meta.url), { type: 'module' })

const CATEGORIES = ['Encoding', 'Crypto', 'Compression', 'Hashing', 'Utility']
const opById = Object.fromEntries(operations.map((o) => [o.id, o]))

export function Pipeline() {
  const { run, busy } = useWorker(useCallback(createWorker, []))
  const [input, setInput] = usePersistentState('devbox:pipeline:input', 'SGVsbG8gMHhLaXQ=')
  const [recipe, setRecipe] = usePersistentState('devbox:pipeline:recipe', [])
  const [result, setResult] = useState(null)
  const [view, setView] = useState('text')

  useEffect(() => {
    let cancelled = false
    run({ kind: 'run', input, steps: recipe })
      .then((r) => { if (!cancelled) setResult(r) })
      .catch((e) => { if (!cancelled && !e.superseded) setResult({ ok: false, error: e.message, outputText: '', outputHex: '' }) })
    return () => { cancelled = true }
  }, [input, recipe, run])

  const addOp = (opId) => {
    const op = opById[opId]
    const params = {}
    for (const p of op.params) params[p.name] = p.default
    setRecipe([...recipe, { opId, params }])
  }
  const removeOp = (i) => setRecipe(recipe.filter((_, idx) => idx !== i))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= recipe.length) return
    const next = recipe.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    setRecipe(next)
  }
  const setParam = (i, name, value) => {
    const next = recipe.slice()
    next[i] = { ...next[i], params: { ...next[i].params, [name]: value } }
    setRecipe(next)
  }

  const output = result ? (view === 'hex' ? result.outputHex : result.outputText) : ''
  const copyValue = result?.outputText || ''

  return (
    <ToolLayout title="Pipeline" subtitle="Chain operations to decode anything — each step feeds the next." copyValue={copyValue}>
      <textarea className="field" placeholder="Paste a blob to decode…" value={input}
        onChange={(e) => setInput(e.target.value)} spellCheck={false} />

      <div className="row" style={{ margin: '12px 0' }}>
        <select className="field" style={{ width: 'auto' }} value=""
          onChange={(e) => { if (e.target.value) addOp(e.target.value) }}>
          <option value="">+ Add operation…</option>
          {CATEGORIES.map((cat) => (
            <optgroup key={cat} label={cat}>
              {operations.filter((o) => o.category === cat).map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {busy && <span className="muted">running…</span>}
      </div>

      <ol className="recipe">
        {recipe.map((step, i) => {
          const op = opById[step.opId]
          const stepInfo = result?.perStep?.[i]
          return (
            <li key={i} className={'recipe__step' + (stepInfo && !stepInfo.ok ? ' recipe__step--error' : '')}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{i + 1}. {op ? op.name : step.opId}</strong>
                <span className="row">
                  <button className="btn" onClick={() => move(i, -1)} title="Move up">↑</button>
                  <button className="btn" onClick={() => move(i, 1)} title="Move down">↓</button>
                  <button className="btn" onClick={() => removeOp(i)} title="Remove">✕</button>
                </span>
              </div>
              {op && op.params.length > 0 && (
                <div className="row" style={{ marginTop: 8 }}>
                  {op.params.map((p) => (
                    <label key={p.name} className="row" style={{ gap: 4 }}>
                      <span className="muted">{p.name}</span>
                      {p.type === 'select' ? (
                        <select className="field" style={{ width: 'auto' }} value={step.params[p.name]}
                          onChange={(e) => setParam(i, p.name, e.target.value)}>
                          {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ) : (
                        <input className="field" style={{ width: 120 }} type={p.type === 'number' ? 'number' : 'text'}
                          value={step.params[p.name]}
                          onChange={(e) => setParam(i, p.name, p.type === 'number' ? Number(e.target.value) : e.target.value)} />
                      )}
                    </label>
                  ))}
                </div>
              )}
              {stepInfo && !stepInfo.ok && <p className="output output--error" style={{ marginTop: 6 }}>{stepInfo.error}</p>}
            </li>
          )
        })}
        {recipe.length === 0 && <li className="muted">No operations yet. Add one above.</li>}
      </ol>

      <div className="row" style={{ margin: '12px 0 6px', justifyContent: 'space-between' }}>
        <span className="muted">Output{result && result.printable != null ? ` · ${Math.round(result.printable * 100)}% printable` : ''}</span>
        <span className="row">
          <button className={'btn' + (view === 'text' ? ' btn--active' : '')} onClick={() => setView('text')}>Text</button>
          <button className={'btn' + (view === 'hex' ? ' btn--active' : '')} onClick={() => setView('hex')}>Hex</button>
        </span>
      </div>
      {result && !result.ok && result.error
        ? <pre className="output output--error">{result.error}</pre>
        : <pre className="output">{output || <span className="muted">Result appears here.</span>}</pre>}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add the import after the existing imports:

```js
import { Pipeline } from './tools/pipeline/Pipeline.jsx'
```

and add this entry as the **first tool after `about`** (so the new Pipeline category appears near the top; full recategorization happens in Phase 6):

```js
  { id: 'pipeline', name: 'Pipeline', icon: '⛓', category: 'Pipeline', component: Pipeline },
```

- [ ] **Step 3: Append styles to `src/styles/global.css`**

```css
.recipe { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.recipe__step {
  padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-elevated);
}
.recipe__step--error { border-color: var(--error); }
.btn--active { border-color: var(--accent); background: var(--accent); color: var(--accent-fg); }
```

- [ ] **Step 4: Verify in browser** — `npm run dev`. Open Pipeline. With default input `SGVsbG8gMHhLaXQ=`, add **From Base64** → output shows `Hello 0xKit`. Add **To Hex** → hex of that. Reorder/remove steps; switch Text/Hex view; add **XOR** with a key and confirm it transforms. Confirm input + recipe persist across refresh.

- [ ] **Step 5: Commit**

```bash
git add src/tools/pipeline/Pipeline.jsx src/tools.config.js src/styles/global.css
git commit -m "feat: add Pipeline recipe builder tool"
```

> **STOP. Phase 2 complete. Wait for go-ahead before Phase 3.**

---

# PHASE 3 — Magic auto-detector

**Demo:** Paste a base64-of-gzip blob, hit Magic, get the ranked decode chain; click a suggestion to load it as the recipe.

### Task 3.1: Magic detector (TDD)

**Files:** Create `src/lib/magic.js`, Create `tests/magic.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/magic.test.js`:

```js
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
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/lib/magic.js`**

```js
import { opById } from './operations/index.js'
import { bytesToText, printableRatio } from './bytes.js'

// Single-step decode operations Magic will try.
const CANDIDATES = [
  'from-base64', 'from-base32', 'from-base58', 'from-hex', 'from-ascii85',
  'from-binary', 'from-decimal', 'url-decode', 'from-morse', 'rot47',
  'gunzip', 'inflate-zlib', 'inflate-raw',
]

const MAGICS = [
  { sig: [0x1f, 0x8b], label: 'gzip' },
  { sig: [0x50, 0x4b, 0x03, 0x04], label: 'zip' },
  { sig: [0x89, 0x50, 0x4e, 0x47], label: 'png' },
  { sig: [0xff, 0xd8, 0xff], label: 'jpeg' },
  { sig: [0x25, 0x50, 0x44, 0x46], label: 'pdf' },
  { sig: [0x7f, 0x45, 0x4c, 0x46], label: 'elf' },
]
const WORDS = ['the', 'and', 'flag', 'key', 'this', 'that', 'password', 'secret', 'ctf', 'http', 'true', 'false', 'admin', 'user', 'login']

function entropy(bytes) {
  if (!bytes.length) return 0
  const counts = new Array(256).fill(0)
  for (const b of bytes) counts[b]++
  let h = 0
  for (const c of counts) if (c) { const p = c / bytes.length; h -= p * Math.log2(p) }
  return h
}

function magicLabel(bytes) {
  for (const m of MAGICS) {
    if (bytes.length >= m.sig.length && m.sig.every((v, i) => bytes[i] === v)) return m.label
  }
  return null
}

export function scoreBytes(bytes) {
  const reasons = []
  let score = 0
  const pr = printableRatio(bytes)
  score += pr * 40
  if (pr > 0.95) reasons.push('mostly printable')
  const ent = entropy(bytes)
  if (ent < 4.5 && bytes.length > 4) { score += 10; reasons.push('low entropy') }
  const label = magicLabel(bytes)
  if (label) { score += 30; reasons.push(`magic: ${label}`) }
  const text = bytesToText(bytes).toLowerCase()
  if (/(flag|ctf)\{/.test(text)) { score += 100; reasons.push('flag marker') }
  let hits = 0
  for (const w of WORDS) if (text.includes(w)) hits++
  if (hits) { score += Math.min(hits * 6, 30); reasons.push(`${hits} word hit(s)`) }
  return { score, reasons, printable: pr, entropy: ent, label }
}

// Recursively try candidate decodes to a small depth, ranking outputs by score.
export async function detect(bytes, { depth = 2 } = {}) {
  const results = []
  async function walk(cur, steps, d) {
    for (const id of CANDIDATES) {
      const op = opById[id]
      let out
      try { out = await op.run(cur, {}) } catch { continue }
      if (!out || !out.length) continue
      const s = scoreBytes(out)
      const chain = [...steps, id]
      results.push({ steps: chain, score: s.score, reasons: s.reasons, preview: bytesToText(out).slice(0, 120) })
      if (d > 1 && s.printable < 0.95) await walk(out, chain, d - 1)
    }
  }
  await walk(bytes, [], depth)
  results.sort((a, b) => b.score - a.score)
  const seen = new Set()
  const top = []
  for (const r of results) {
    const k = r.steps.join('>')
    if (seen.has(k)) continue
    seen.add(k)
    top.push(r)
    if (top.length >= 8) break
  }
  return top
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/magic.js tests/magic.test.js
git commit -m "feat: add Magic auto-detector with scoring tests"
```

### Task 3.2: Wire Magic into the worker

**Files:** Modify `src/workers/pipeline.worker.js`.

- [ ] **Step 1: Add the import at the top**

```js
import { detect } from '../lib/magic.js'
```

- [ ] **Step 2: Replace the `else` branch** (the `unknown payload kind` line) with a magic branch:

```js
    } else if (payload.kind === 'magic') {
      const guesses = await detect(toBytes(payload.input), { depth: payload.depth ?? 2 })
      self.postMessage({ id, type: 'done', result: { guesses } })
    } else {
      self.postMessage({ id, type: 'error', message: `unknown payload kind: ${payload.kind}` })
    }
```

- [ ] **Step 3: Commit**

```bash
git add src/workers/pipeline.worker.js
git commit -m "feat: handle magic detection in pipeline worker"
```

### Task 3.3: Magic button + suggestions in the Pipeline UI

**Files:** Modify `src/tools/pipeline/Pipeline.jsx`.

- [ ] **Step 1: Add suggestion state** — after the `const [view, setView] = useState('text')` line, add:

```js
  const [guesses, setGuesses] = useState(null)
  const [detecting, setDetecting] = useState(false)

  const runMagic = () => {
    setDetecting(true)
    run({ kind: 'magic', input })
      .then((r) => setGuesses(r.guesses))
      .catch((e) => { if (!e.superseded) setGuesses([]) })
      .finally(() => setDetecting(false))
  }
  const applyGuess = (steps) => {
    setRecipe(steps.map((opId) => {
      const op = opById[opId]
      const params = {}
      for (const p of op.params) params[p.name] = p.default
      return { opId, params }
    }))
    setGuesses(null)
  }
```

- [ ] **Step 2: Add the Magic button** — in the `+ Add operation…` row, after the `<select>…</select>`, add:

```js
        <button className="btn" onClick={runMagic} disabled={detecting}>✨ Magic</button>
```

- [ ] **Step 3: Render suggestions** — directly below that `div.row` (before the `<ol className="recipe">`), add:

```js
      {guesses && (
        <div className="magic">
          {guesses.length === 0 ? (
            <p className="muted">No confident decode found.</p>
          ) : (
            <ul className="magic__list">
              {guesses.map((g, i) => (
                <li key={i}>
                  <button className="btn magic__guess" onClick={() => applyGuess(g.steps)}>
                    <strong>{g.steps.join(' → ')}</strong>
                    <span className="muted"> · {g.reasons.join(', ') || 'decoded'}</span>
                    <div className="magic__preview">{g.preview}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
```

- [ ] **Step 4: Append styles to `src/styles/global.css`**

```css
.magic { margin-bottom: 12px; }
.magic__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.magic__guess { width: 100%; text-align: left; display: block; }
.magic__preview { margin-top: 4px; font: 12px/1.4 ui-monospace, monospace; color: var(--fg-muted); white-space: pre-wrap; word-break: break-word; }
```

- [ ] **Step 5: Verify in browser** — `npm run dev`. In Pipeline, clear the recipe, set input to a base64 string (e.g. `btoa('flag{magic_works}')` = `ZmxhZ3ttYWdpY193b3Jrc30=`), click **✨ Magic** → a ranked suggestion `from-base64` with a `flag{` preview appears at top. Click it → recipe loads and output shows the flag.

- [ ] **Step 6: Commit**

```bash
git add src/tools/pipeline/Pipeline.jsx src/styles/global.css
git commit -m "feat: add Magic button and suggestions to Pipeline"
```

> **STOP. Phase 3 complete. Wait for go-ahead before Phase 4.**

---

# PHASE 4 — Standalone crypto tools

**Demo:** Solve a Caesar/Vigenère and brute an XOR without building a recipe.

### Task 4.1: Cipher solver logic (TDD)

**Files:** Create `src/tools/cipher/logic.js`, Create `tests/cipher.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/cipher.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { caesarTable, frequency, vigenereDecrypt, guessKeyLength } from '../src/tools/cipher/logic.js'
import { vigenereText } from '../src/lib/operations/crypto.js'

describe('cipher solver', () => {
  it('caesar table includes the right shift', () => {
    const table = caesarTable('KHOOR') // ROT3 of HELLO
    const hit = table.find((r) => r.text === 'HELLO')
    expect(hit).toBeDefined()
    expect(hit.n).toBe(23) // shifting ciphertext by 23 == decrypting ROT3
  })
  it('frequency counts letters', () => {
    const f = frequency('aabbbc')
    expect(f[0]).toEqual({ letter: 'B', count: 3 })
  })
  it('vigenere decrypt recovers plaintext', () => {
    expect(vigenereDecrypt('LXFOPVEFRNHR', 'LEMON')).toBe('ATTACKATDAWN')
  })
  it('guesses the key length of a vigenere ciphertext', () => {
    // Encrypt real English text with a 5-letter key; IC analysis should rank the
    // true period (5, or its multiple 10) near the top.
    const plain = ('the index of coincidence is a statistic that measures how letters ' +
      'are distributed in a text and it helps recover the length of a vigenere key').toUpperCase()
    const ct = vigenereText(plain, 'LEMON', false)
    const guess = guessKeyLength(ct, 10)
    expect(guess.slice(0, 3).map((g) => g.len)).toContain(5)
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/tools/cipher/logic.js`**

```js
import { vigenereText } from '../../lib/operations/crypto.js'

// All 26 Caesar shifts of the input, so the reader can eyeball the plaintext.
export function caesarTable(text) {
  const rows = []
  for (let n = 0; n < 26; n++) {
    let out = ''
    for (const ch of text) {
      const c = ch.charCodeAt(0)
      if (c >= 65 && c <= 90) out += String.fromCharCode(65 + ((c - 65 + n) % 26))
      else if (c >= 97 && c <= 122) out += String.fromCharCode(97 + ((c - 97 + n) % 26))
      else out += ch
    }
    rows.push({ n, text: out })
  }
  return rows
}

// Letter frequency (A–Z), descending by count.
export function frequency(text) {
  const counts = {}
  for (const ch of text.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') counts[ch] = (counts[ch] || 0) + 1
  }
  return Object.entries(counts)
    .map(([letter, count]) => ({ letter, count }))
    .sort((a, b) => b.count - a.count)
}

export function vigenereDecrypt(text, key) {
  return vigenereText(text, key, true)
}

// Index of coincidence for a string of letters.
function ic(letters) {
  const n = letters.length
  if (n < 2) return 0
  const counts = {}
  for (const c of letters) counts[c] = (counts[c] || 0) + 1
  let sum = 0
  for (const k in counts) sum += counts[k] * (counts[k] - 1)
  return sum / (n * (n - 1))
}

// Guess Vigenère key length by average IC of each candidate period's columns.
// English plaintext IC ≈ 0.066; the true period scores highest.
export function guessKeyLength(text, maxLen = 12) {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, '')
  const scores = []
  for (let len = 1; len <= maxLen; len++) {
    let total = 0
    for (let i = 0; i < len; i++) {
      let col = ''
      for (let j = i; j < letters.length; j += len) col += letters[j]
      total += ic(col)
    }
    scores.push({ len, ic: total / len })
  }
  return scores.sort((a, b) => b.ic - a.ic)
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/cipher/logic.js tests/cipher.test.js
git commit -m "feat: add cipher solver logic with tests"
```

### Task 4.2: Cipher component + register

**Files:** Create `src/tools/cipher/Cipher.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/cipher/Cipher.jsx`**

```jsx
import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { caesarTable, frequency, vigenereDecrypt, guessKeyLength } from './logic.js'

export function Cipher() {
  const [text, setText] = usePersistentState('devbox:cipher:text', 'Wklv lv d Fdhvdu flskhu')
  const [vkey, setVkey] = usePersistentState('devbox:cipher:vkey', '')

  const caesar = useMemo(() => caesarTable(text), [text])
  const freq = useMemo(() => frequency(text), [text])
  const vig = useMemo(() => (vkey.trim() ? vigenereDecrypt(text, vkey) : ''), [text, vkey])
  const keyLens = useMemo(() => guessKeyLength(text, 12).slice(0, 3), [text])

  return (
    <ToolLayout title="Cipher Solver" subtitle="Caesar brute-force, frequency, and Vigenère" copyValue={vig || caesar.map((r) => `${r.n}: ${r.text}`).join('\n')}>
      <textarea className="field" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />

      <h3 className="about__heading">Caesar / ROT brute-force</h3>
      <pre className="output">{caesar.map((r) => `ROT${String(r.n).padStart(2, '0')}  ${r.text}`).join('\n')}</pre>

      <h3 className="about__heading">Vigenère</h3>
      <input className="field" placeholder="key (leave blank to skip)…" value={vkey}
        onChange={(e) => setVkey(e.target.value)} spellCheck={false} />
      <p className="muted">Likely key lengths (by index of coincidence): {keyLens.map((k) => `${k.len} (${k.ic.toFixed(3)})`).join(', ')}</p>
      {vig && <pre className="output">{vig}</pre>}

      <h3 className="about__heading">Letter frequency</h3>
      <pre className="output">{freq.map((f) => `${f.letter}: ${f.count}`).join('\n') || '—'}</pre>
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add import:

```js
import { Cipher } from './tools/cipher/Cipher.jsx'
```

and an entry (place near the other crypto-ish tools; final categories come in Phase 6):

```js
  { id: 'cipher', name: 'Cipher Solver', icon: '🔐', category: 'Crypto', component: Cipher },
```

- [ ] **Step 3: Verify in browser** — `npm run dev`. Open Cipher Solver. Default text decrypts at ROT23 to "This is a Caesar cipher" in the brute-force list. Frequency table renders. Enter a Vigenère key to see the decryption.

- [ ] **Step 4: Commit**

```bash
git add src/tools/cipher/Cipher.jsx src/tools.config.js
git commit -m "feat: add Cipher Solver tool"
```

### Task 4.3: XOR tool logic (TDD)

**Files:** Create `src/tools/xor/logic.js`, Create `tests/xor.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/xor.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { singleByteBruteforce } from '../src/tools/xor/logic.js'
import { toBytes } from '../src/lib/bytes.js'

describe('xor single-byte brute-force', () => {
  it('recovers a flag XORed with one byte', () => {
    const plain = 'flag{xor_me}'
    const key = 0x42
    const ct = new Uint8Array(toBytes(plain).map((b) => b ^ key))
    const top = singleByteBruteforce(ct)
    const best = top.find((c) => c.text === plain)
    expect(best).toBeDefined()
    expect(best.key).toBe(key)
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/tools/xor/logic.js`**

```js
import { bytesToText, printableRatio } from '../../lib/bytes.js'

// Try all 256 single-byte keys, returning candidates sorted by how printable
// the result is (most likely plaintext first).
export function singleByteBruteforce(bytes) {
  const out = []
  for (let key = 0; key < 256; key++) {
    const dec = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) dec[i] = bytes[i] ^ key
    out.push({ key, text: bytesToText(dec), printable: printableRatio(dec) })
  }
  return out.sort((a, b) => b.printable - a.printable)
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/xor/logic.js tests/xor.test.js
git commit -m "feat: add XOR single-byte brute-force with test"
```

### Task 4.4: XOR component + register

**Files:** Create `src/tools/xor/Xor.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/xor/Xor.jsx`**

```jsx
import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { hexToBytes, toBytes, bytesToText } from '../../lib/bytes.js'
import { singleByteBruteforce } from './logic.js'

function parseInput(value, format) {
  if (format === 'hex') return hexToBytes(value)
  return toBytes(value)
}

export function Xor() {
  const [value, setValue] = usePersistentState('devbox:xor:input', '')
  const [format, setFormat] = usePersistentState('devbox:xor:format', 'utf8')

  const result = useMemo(() => {
    if (!value.trim()) return { ok: true, top: [] }
    try {
      const bytes = parseInput(value, format)
      return { ok: true, top: singleByteBruteforce(bytes).slice(0, 12) }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }, [value, format])

  return (
    <ToolLayout title="XOR Brute-Force" subtitle="Single-byte XOR key recovery, ranked by printability"
      copyValue={result.ok && result.top[0] ? result.top[0].text : ''}>
      <div className="row" style={{ marginBottom: 8 }}>
        <label className="row" style={{ gap: 4 }}>
          <span className="muted">input format</span>
          <select className="field" style={{ width: 'auto' }} value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="utf8">utf8</option>
            <option value="hex">hex</option>
          </select>
        </label>
      </div>
      <textarea className="field" placeholder={format === 'hex' ? 'paste hex bytes…' : 'paste ciphertext…'}
        value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
      {result.ok ? (
        <pre className="output">
          {result.top.length
            ? result.top.map((c) => `key 0x${c.key.toString(16).padStart(2, '0')} (${Math.round(c.printable * 100)}%)  ${c.text}`).join('\n')
            : 'Top candidates appear here.'}
        </pre>
      ) : (
        <pre className="output output--error">{result.error}</pre>
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add import:

```js
import { Xor } from './tools/xor/Xor.jsx'
```

and entry:

```js
  { id: 'xor', name: 'XOR Brute-Force', icon: '⊕', category: 'Crypto', component: Xor },
```

- [ ] **Step 3: Verify in browser** — `npm run dev`. Open XOR Brute-Force. Paste hex `2e2225236d3a3631386f6738273f` (that is `flag{xor_me}` XOR 0x42 — or generate your own), set format to hex; the top candidate shows the plaintext with its key.

- [ ] **Step 4: Commit**

```bash
git add src/tools/xor/Xor.jsx src/tools.config.js
git commit -m "feat: add XOR Brute-Force tool"
```

> **STOP. Phase 4 complete. Wait for go-ahead before Phase 5.**

---

# PHASE 5 — Forensics tools

**Demo:** Drop a file, see its type / hex / strings; identify a hash by its shape.

### Task 5.1: File inspector logic (TDD)

**Files:** Create `src/tools/fileinspect/logic.js`, Create `tests/fileinspect.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/fileinspect.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { detectFileType, hexDump, extractStrings } from '../src/tools/fileinspect/logic.js'

describe('file inspector', () => {
  it('detects PNG by magic bytes', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2])
    expect(detectFileType(png).label).toBe('PNG image')
  })
  it('falls back to unknown', () => {
    expect(detectFileType(new Uint8Array([1, 2, 3])).label).toBe('Unknown')
  })
  it('hex dump formats offset/hex/ascii', () => {
    const lines = hexDump(new Uint8Array([0x41, 0x42, 0x43]))
    expect(lines[0]).toMatch(/^00000000/)
    expect(lines[0]).toMatch(/41 42 43/)
    expect(lines[0]).toMatch(/ABC/)
  })
  it('extracts printable strings of min length', () => {
    const bytes = new Uint8Array([1, 0x66, 0x6c, 0x61, 0x67, 0, 2, 0x68, 0x69])
    expect(extractStrings(bytes, 4)).toContain('flag')
    expect(extractStrings(bytes, 4)).not.toContain('hi')
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/tools/fileinspect/logic.js`**

```js
const SIGNATURES = [
  { sig: [0x89, 0x50, 0x4e, 0x47], label: 'PNG image' },
  { sig: [0xff, 0xd8, 0xff], label: 'JPEG image' },
  { sig: [0x47, 0x49, 0x46, 0x38], label: 'GIF image' },
  { sig: [0x25, 0x50, 0x44, 0x46], label: 'PDF document' },
  { sig: [0x50, 0x4b, 0x03, 0x04], label: 'ZIP archive' },
  { sig: [0x1f, 0x8b], label: 'GZIP archive' },
  { sig: [0x7f, 0x45, 0x4c, 0x46], label: 'ELF executable' },
  { sig: [0x52, 0x61, 0x72, 0x21], label: 'RAR archive' },
  { sig: [0x42, 0x4d], label: 'BMP image' },
]

export function detectFileType(bytes) {
  for (const s of SIGNATURES) {
    if (bytes.length >= s.sig.length && s.sig.every((v, i) => bytes[i] === v)) {
      return { label: s.label, hex: s.sig.map((b) => b.toString(16).padStart(2, '0')).join(' ') }
    }
  }
  return { label: 'Unknown', hex: '' }
}

// Classic 16-byte-per-row hex dump: offset, hex columns, ascii gutter.
export function hexDump(bytes, maxBytes = 4096) {
  const lines = []
  const len = Math.min(bytes.length, maxBytes)
  for (let off = 0; off < len; off += 16) {
    const row = bytes.subarray(off, Math.min(off + 16, len))
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ')
    let ascii = ''
    for (const b of row) ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'
    lines.push(`${off.toString(16).padStart(8, '0')}  ${hex}  ${ascii}`)
  }
  return lines
}

// Runs of printable ASCII at least `min` chars long (like Unix `strings`).
export function extractStrings(bytes, min = 4) {
  const out = []
  let cur = ''
  for (const b of bytes) {
    if (b >= 32 && b <= 126) cur += String.fromCharCode(b)
    else { if (cur.length >= min) out.push(cur); cur = '' }
  }
  if (cur.length >= min) out.push(cur)
  return out
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/fileinspect/logic.js tests/fileinspect.test.js
git commit -m "feat: add file inspector logic with tests"
```

### Task 5.2: File inspector component + register

**Files:** Create `src/tools/fileinspect/FileInspect.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/fileinspect/FileInspect.jsx`**

```jsx
import { useState } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { detectFileType, hexDump, extractStrings } from './logic.js'
import { formatBytes } from '../filehash/logic.js'

const SCAN_LIMIT = 256 * 1024 // inspect the first 256 KiB to stay responsive

export function FileInspect() {
  const [info, setInfo] = useState(null)

  const inspect = async (file) => {
    if (!file) return
    const slice = file.slice(0, SCAN_LIMIT)
    const bytes = new Uint8Array(await slice.arrayBuffer())
    setInfo({
      name: file.name,
      size: file.size,
      truncated: file.size > SCAN_LIMIT,
      type: detectFileType(bytes),
      hex: hexDump(bytes, 4096).join('\n'),
      strings: extractStrings(bytes, 4).slice(0, 200).join('\n'),
    })
  }

  const onDrop = (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) inspect(e.dataTransfer.files[0]) }

  return (
    <ToolLayout title="File Inspector" subtitle="Magic-byte type, hex dump, and strings — all offline" copyValue={info?.strings || ''}>
      <div
        onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
        style={{ border: '2px dashed var(--border)', borderRadius: 12, padding: 28, textAlign: 'center', color: 'var(--fg-muted)', cursor: 'pointer' }}
        onClick={() => document.getElementById('fileinspect-input').click()}
      >
        Drag a file here, or click to choose one.
        <input id="fileinspect-input" type="file" style={{ display: 'none' }} onChange={(e) => inspect(e.target.files[0])} />
      </div>

      {info && (
        <>
          <p className="muted" style={{ marginTop: 12 }}>
            {info.name} · {formatBytes(info.size)} · <span className="badge">{info.type.label}</span>
            {info.truncated && ` · inspecting first ${formatBytes(SCAN_LIMIT)}`}
          </p>
          <h3 className="about__heading">Hex dump</h3>
          <pre className="output" style={{ maxHeight: 280, overflow: 'auto' }}>{info.hex}</pre>
          <h3 className="about__heading">Strings (≥4)</h3>
          <pre className="output" style={{ maxHeight: 280, overflow: 'auto' }}>{info.strings || '—'}</pre>
        </>
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add import:

```js
import { FileInspect } from './tools/fileinspect/FileInspect.jsx'
```

and entry:

```js
  { id: 'fileinspect', name: 'File Inspector', icon: '🔎', category: 'Forensics', component: FileInspect },
```

- [ ] **Step 3: Verify in browser** — `npm run dev`. Drop a PNG/PDF/ZIP: the badge shows the detected type, the hex dump renders with offset/hex/ascii columns, and printable strings list. Drop a text file: strings show its contents.

- [ ] **Step 4: Commit**

```bash
git add src/tools/fileinspect/FileInspect.jsx src/tools.config.js
git commit -m "feat: add File Inspector tool"
```

### Task 5.3: Hash ID logic (TDD)

**Files:** Create `src/tools/hashid/logic.js`, Create `tests/hashid.test.js`.

- [ ] **Step 1: Write the failing test** — `tests/hashid.test.js`:

```js
import { describe, it, expect } from 'vitest'
import { identifyHash } from '../src/tools/hashid/logic.js'

describe('identifyHash', () => {
  it('flags a 32-hex string as MD5', () => {
    const names = identifyHash('d41d8cd98f00b204e9800998ecf8427e').map((h) => h.name)
    expect(names).toContain('MD5')
  })
  it('flags a 40-hex string as SHA-1', () => {
    expect(identifyHash('da39a3ee5e6b4b0d3255bfef95601890afd80709').map((h) => h.name)).toContain('SHA-1')
  })
  it('flags a 64-hex string as SHA-256', () => {
    const s = 'a'.repeat(64)
    expect(identifyHash(s).map((h) => h.name)).toContain('SHA-256')
  })
  it('returns empty for non-hash input', () => {
    expect(identifyHash('not a hash!!')).toEqual([])
  })
})
```

- [ ] **Step 2: Run to verify it fails** — `npm run test` → FAIL.

- [ ] **Step 3: Implement `src/tools/hashid/logic.js`**

```js
// Identify likely hash algorithms from a digest's length and alphabet. Heuristic
// only — multiple algorithms share a length, so several candidates may return.
const HEX = /^[0-9a-fA-F]+$/

const BY_LENGTH = {
  32: ['MD5', 'MD4', 'NTLM'],
  40: ['SHA-1', 'RIPEMD-160'],
  56: ['SHA-224'],
  64: ['SHA-256', 'SHA3-256', 'BLAKE2s'],
  96: ['SHA-384'],
  128: ['SHA-512', 'SHA3-512', 'BLAKE2b'],
}

export function identifyHash(input) {
  const s = input.trim()
  if (!s || !HEX.test(s)) return []
  const names = BY_LENGTH[s.length]
  if (!names) return []
  return names.map((name) => ({ name, bits: s.length * 4 }))
}
```

- [ ] **Step 4: Run to verify it passes** — `npm run test` → PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tools/hashid/logic.js tests/hashid.test.js
git commit -m "feat: add hash identifier logic with tests"
```

### Task 5.4: Hash ID component + register

**Files:** Create `src/tools/hashid/HashId.jsx`, Modify `src/tools.config.js`.

- [ ] **Step 1: Create `src/tools/hashid/HashId.jsx`**

```jsx
import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { identifyHash } from './logic.js'

export function HashId() {
  const [input, setInput] = usePersistentState('devbox:hashid', '')
  const matches = useMemo(() => identifyHash(input), [input])

  return (
    <ToolLayout title="Hash Identifier" subtitle="Guess the algorithm from a digest's shape"
      copyValue={matches.map((m) => m.name).join(', ')}>
      <input className="field" placeholder="paste a hash…" value={input}
        onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      {input.trim() && (
        matches.length ? (
          <div className="row" style={{ marginTop: 12 }}>
            {matches.map((m) => <span key={m.name} className="badge">{m.name} · {m.bits}-bit</span>)}
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 12 }}>No known hash matches this length/charset.</p>
        )
      )}
    </ToolLayout>
  )
}
```

- [ ] **Step 2: Register in `src/tools.config.js`** — add import:

```js
import { HashId } from './tools/hashid/HashId.jsx'
```

and entry:

```js
  { id: 'hashid', name: 'Hash Identifier', icon: '❓', category: 'Forensics', component: HashId },
```

- [ ] **Step 3: Verify in browser** — `npm run dev`. Paste a 32-hex MD5 → badges show MD5/MD4/NTLM; a 64-hex → SHA-256 etc.; garbage → no-match message.

- [ ] **Step 4: Commit**

```bash
git add src/tools/hashid/HashId.jsx src/tools.config.js
git commit -m "feat: add Hash Identifier tool"
```

> **STOP. Phase 5 complete. Wait for go-ahead before Phase 6.**

---

# PHASE 6 — Reprofile shell (rename, drop generic tools, recategorize)

**Demo:** The app presents as **0xKit** with CTF categories and no leftover dev tools.

### Task 6.1: Minimalist line-icon set + rebrand the shell

**Theme note:** 0xKit is **monochrome** (no colored accents — the theme `--accent` is already grayscale) and uses **minimalist line SVG icons, NOT emoji**. This task creates the icon set and replaces every emoji glyph (sidebar tool icons + header brand) with it.

**Files:** Create `src/components/icons.jsx`, Modify `src/components/Sidebar.jsx`, Modify `src/components/Header.jsx`, Modify `src/styles/global.css`, Modify `index.html`, Modify `vite.config.js`.

- [ ] **Step 1: Create `src/components/icons.jsx`** — a zero-dependency monochrome line-icon set. Each icon is a 24×24 stroke SVG that inherits `currentColor`, so it follows the theme and the active-item color.

```jsx
// Minimalist monochrome line icons (no emoji). Each entry is a 24x24 stroke SVG
// that inherits the current text color, so icons follow the theme + active state.
const PATHS = {
  info: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
  pipeline: <><path d="M9 17H7A5 5 0 0 1 7 7h2" /><path d="M15 7h2a5 5 0 0 1 0 10h-2" /><line x1="8" y1="12" x2="16" y2="12" /></>,
  lock: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
  xor: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></>,
  code: <><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></>,
  link: <><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></>,
  search: <><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
  help: <><circle cx="12" cy="12" r="10" /><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></>,
  hash: <><line x1="4" y1="9" x2="20" y2="9" /><line x1="4" y1="15" x2="20" y2="15" /><line x1="10" y1="3" x2="8" y2="21" /><line x1="16" y1="3" x2="14" y2="21" /></>,
  key: <><circle cx="7.5" cy="15.5" r="5.5" /><path d="M11 12l9-9" /><path d="M16 5l3 3" /></>,
  regex: <><path d="M17 3v10" /><path d="m12.67 5.5 8.66 5" /><path d="m12.67 10.5 8.66-5" /><rect x="3" y="15" width="6" height="6" rx="2" /></>,
  diff: <><path d="M5 7h14" /><path d="M5 12h14" /><path d="M5 17h14" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  terminal: <><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></>,
}

export function Icon({ name, size = 18 }) {
  const path = PATHS[name]
  if (!path) return null
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      {path}
    </svg>
  )
}
```

- [ ] **Step 2: Render icons in `src/components/Sidebar.jsx`** — add the import `import { Icon } from './icons.jsx'` and replace the icon span `<span className="sidebar__icon">{tool.icon}</span>` with:

```jsx
                    <span className="sidebar__icon"><Icon name={tool.icon} /></span>
```

(`tool.icon` becomes an icon key string — see Task 6.3.)

- [ ] **Step 3: Update `src/components/Header.jsx`** — add `import { Icon } from './icons.jsx'` and replace the brand span with the terminal mark + wordmark:

```jsx
      <span className="header__brand"><Icon name="terminal" size={18} /> 0xKit</span>
```

- [ ] **Step 4: Align the brand + center icons** — in `src/styles/global.css`, update `.header__brand` and `.sidebar__icon`:

```css
.header__brand { font-weight: 700; font-size: 16px; letter-spacing: -0.01em; display: inline-flex; align-items: center; gap: 8px; }
.sidebar__icon { width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center; }
```

(These replace the existing `.header__brand` and `.sidebar__icon` rules — do not duplicate them.)

- [ ] **Step 5: Update `index.html` title** — replace the `<title>` line:

```html
    <title>0xKit — Offline CTF Field Kit</title>
```

- [ ] **Step 6: Update `vite.config.js` manifest** — set the PWA manifest name/short_name:

```js
        name: '0xKit — Offline CTF Field Kit',
        short_name: '0xKit',
```

- [ ] **Step 7: Commit**

```bash
git add src/components/icons.jsx src/components/Sidebar.jsx src/components/Header.jsx src/styles/global.css index.html vite.config.js
git commit -m "feat: add minimalist line-icon set and rebrand shell to 0xKit"
```

### Task 6.2: Rewrite About for 0xKit

**Files:** Modify `src/tools/about/About.jsx`.

- [ ] **Step 1: Replace the `ToolLayout` contents** (keep the install-button block and `useInstallPrompt` import intact). Set the title/subtitle and intro copy:

```jsx
    <ToolLayout title="0xKit" subtitle="Your offline CTF field kit">
      <div className="about">
        <p>
          A fast, offline, zero-trust toolkit for CTF recon, cryptography, and
          forensics. Paste challenge data and decode it entirely in your browser —
          nothing you touch ever leaves your machine.
        </p>
        <ul className="about__points">
          <li>Chain operations in the <strong>Pipeline</strong>, or hit <strong>Magic</strong> to auto-detect an encoding.</li>
          <li>Classical crypto, XOR brute-force, hashing, and file forensics built in.</li>
          <li>Works offline, installable as a PWA. Zero tracking, zero external calls.</li>
          <li>Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to search tools.</li>
        </ul>
```

Leave the existing `<div className="about__install">…</div>` block and the closing tags exactly as they are.

- [ ] **Step 2: Verify** — `npm run dev`, open About: shows 0xKit copy and the install button still works.

- [ ] **Step 3: Commit**

```bash
git add src/tools/about/About.jsx
git commit -m "feat: rewrite About for 0xKit identity"
```

### Task 6.3: Drop generic tools and recategorize the config

**Files:** Modify `src/tools.config.js`, Delete `src/tools/json/`, `src/tools/color/`, `src/tools/cron/`, `src/tools/textcase/`.

- [ ] **Step 1: Replace `src/tools.config.js` entirely** with the final 0xKit config:

```js
import { About } from './tools/about/About.jsx'
import { Pipeline } from './tools/pipeline/Pipeline.jsx'
import { Cipher } from './tools/cipher/Cipher.jsx'
import { Xor } from './tools/xor/Xor.jsx'
import { Base64 } from './tools/base64/Base64.jsx'
import { UrlCodec } from './tools/url/UrlCodec.jsx'
import { FileInspect } from './tools/fileinspect/FileInspect.jsx'
import { HashId } from './tools/hashid/HashId.jsx'
import { FileHash } from './tools/filehash/FileHash.jsx'
import { HashGenerator } from './tools/hash/HashGenerator.jsx'
import { Jwt } from './tools/jwt/Jwt.jsx'
import { RegexTester } from './tools/regex/RegexTester.jsx'
import { Diff } from './tools/diff/Diff.jsx'
import { Timestamp } from './tools/timestamp/Timestamp.jsx'

// Single source of truth. Add a tool here (id, name, icon, category, component)
// and the sidebar, router, and search pick it up automatically.
// `icon` is a key into the line-icon set in `src/components/icons.jsx` (no emoji).
export const tools = [
  { id: 'about', name: 'About', icon: 'info', category: 'About', component: About },

  { id: 'pipeline', name: 'Pipeline', icon: 'pipeline', category: 'Pipeline', component: Pipeline },

  { id: 'cipher', name: 'Cipher Solver', icon: 'lock', category: 'Crypto', component: Cipher },
  { id: 'xor', name: 'XOR Brute-Force', icon: 'xor', category: 'Crypto', component: Xor },

  { id: 'base64', name: 'Base64', icon: 'code', category: 'Encoding', component: Base64 },
  { id: 'url', name: 'URL Encode', icon: 'link', category: 'Encoding', component: UrlCodec },

  { id: 'fileinspect', name: 'File Inspector', icon: 'search', category: 'Forensics', component: FileInspect },
  { id: 'hashid', name: 'Hash Identifier', icon: 'help', category: 'Forensics', component: HashId },
  { id: 'filehash', name: 'File Hash', icon: 'file', category: 'Forensics', component: FileHash },
  { id: 'hash', name: 'Hash Generator', icon: 'hash', category: 'Forensics', component: HashGenerator },

  { id: 'jwt', name: 'JWT Decoder', icon: 'key', category: 'Recon', component: Jwt },
  { id: 'regex', name: 'Regex Tester', icon: 'regex', category: 'Recon', component: RegexTester },
  { id: 'diff', name: 'Text Diff', icon: 'diff', category: 'Recon', component: Diff },
  { id: 'timestamp', name: 'Timestamp', icon: 'clock', category: 'Recon', component: Timestamp },
]
```

- [ ] **Step 2: Delete the dropped tool folders**

```bash
git rm -r src/tools/json src/tools/color src/tools/cron src/tools/textcase
```

- [ ] **Step 3: Verify in browser** — `npm run dev`. Sidebar shows groups in order: About, Pipeline, Crypto, Encoding, Forensics, Recon. No JSON/Color/Cron/Text Case. Every tool opens; deep links (`#pipeline`, `#cipher`, …) work; search + Ctrl+K work; no console errors about missing imports.

- [ ] **Step 4: Commit**

```bash
git add src/tools.config.js
git commit -m "feat: recategorize tools into CTF groups and drop generic dev tools"
```

### Task 6.4: Update README + devlogs

**Files:** Modify `README.md`; Create `docs/devlogs/devlog-3.txt` (optional build-in-public note).

- [ ] **Step 1: Update `README.md`** — change the title/intro to describe 0xKit (offline CTF field kit), list the categories (Pipeline + Magic, Crypto, Encoding, Forensics, Recon), note zero-dependency and the hand-rolled MD5/SHA-1/SHA-256 + pipeline engine as the engineering highlights. Keep the `_coming soon_` URL placeholder (filled in Phase 7).

- [ ] **Step 2: Commit**

```bash
git add README.md docs/devlogs
git commit -m "docs: update README for 0xKit reprofile"
```

### Task 6.5: Phase gate

- [ ] **Step 1:** `npm run test` → all suites green.
- [ ] **Step 2:** `npm run build` → clean; `dist/sw.js`, `dist/manifest.webmanifest`, and the `pipeline.worker`, `diff.worker`, `filehash.worker` chunks all present.

> **STOP. Phase 6 complete. Wait for go-ahead before Phase 7.**

---

# PHASE 7 — Ship

**Demo:** 0xKit live on GitHub Pages, all tools working, loads offline.

> Several steps here are **manual GitHub actions only the user can do** (creating/renaming the repo, enabling Pages). The plan marks those clearly; the agent does the local prep and verification.

### Task 7.1: Pre-flight

- [ ] **Step 1:** Confirm `git status` is clean except the intentional `src/tools/regex/logic.js` user change (leave it as-is or let the user decide to commit it).
- [ ] **Step 2:** `npm run build` clean. `npm run preview` and click through every tool once on the production build.

### Task 7.2: Deploy (user-driven)

- [ ] **Step 1 (user):** Ensure a GitHub repo named `devbox` exists under the user's account.
- [ ] **Step 2 (user/agent):** Rename branch and push:

```bash
git branch -M main
git remote -v   # confirm origin points at the devbox repo; if missing, user adds it
git push -u origin main
```

- [ ] **Step 3 (user):** GitHub → repo Settings → Pages → Source = **GitHub Actions**. Confirm the existing `.github/workflows/deploy.yml` runs and deploys.
- [ ] **Step 4:** Watch the Actions run go green; note the published URL (`https://<user>.github.io/devbox/`).

### Task 7.3: Verify live + finalize README

- [ ] **Step 1:** On the live URL, verify: Pipeline runs + Magic detects, Cipher/XOR/File Inspector/Hash ID work, JWT/Regex/Diff/Timestamp work, deep links load, theme + persistence survive refresh, and the app loads offline (DevTools → Network → Offline, reload).
- [ ] **Step 2:** Put the real URL into `README.md` (replace `_coming soon_`).
- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add live 0xKit URL"
git push
```

> **STOP. 0xKit shipped.**

