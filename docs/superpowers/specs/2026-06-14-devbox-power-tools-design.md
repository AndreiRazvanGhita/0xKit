# DevBox Power Tools — Design Spec

**Date:** 2026-06-14
**Status:** Approved
**Builds on:** `2026-06-13-devbox-design.md` (the base 8-tool app)

## Summary

Expand DevBox from simple converters into a toolbox that does real engineering
work, by adding four genuinely harder tools plus the infrastructure to run heavy
compute off the main thread. This both deepens the app ("what it does") and
demonstrates non-trivial engineering ("how it's done"): a reusable Web Worker
harness, real cryptographic signature verification, a Myers/LCS diff, a
hand-written incremental SHA-256, and a cron engine. The work ends by deploying
the app live to GitHub Pages so it is demonstrably working and usable.

## Motivation

Two submission gaps to close:
1. **Working and usable** — the app is code-complete but not deployed; reviewers
   need a live URL. This spec ends with a real deploy + verification.
2. **Effort / 3+ hours / thoughtful execution** — the base app is simple. These
   power tools add legitimate algorithmic and concurrency depth, plus a test
   suite, which together represent substantial, reviewable effort.

## Locked decisions

| Decision | Choice |
|---|---|
| Primary thrust | Hard "power tools" + Web Workers |
| Tools to build | JWT decoder+verifier, Text Diff, Cron explainer, File hash |
| File-hash progress | Real incremental SHA-256 implemented in JS, chunked, in a Web Worker |
| Tests | Add a focused Vitest suite over the pure logic (reverses the base app's no-tests decision for this new, algorithm-heavy code) |
| Sidebar | Group tools under category headers via a `category` field |
| Closing step | Deploy to GitHub Pages and verify live (commit About tool + devlogs first) |
| Dependencies | Still zero runtime/tool-logic npm packages; Vitest is a dev dependency only |

## Architecture

### Web Worker harness (the core new infrastructure)

- `src/hooks/useWorker.js` — a hook wrapping a worker instance with:
  - a `run(payload)` call that returns a Promise resolving with the final result,
  - a progress channel (`onProgress(fraction)`), and
  - automatic termination/cleanup on unmount and cancellation of superseded runs.
- Workers are authored as ES module workers and imported via Vite's
  `new Worker(new URL('./x.worker.js', import.meta.url), { type: 'module' })`
  form so they bundle correctly under the `/devbox/` base.
- Message protocol: main → worker `{ id, payload }`; worker → main
  `{ id, type: 'progress', fraction }` and `{ id, type: 'done', result }` /
  `{ id, type: 'error', message }`. The `id` lets `useWorker` ignore stale
  responses when input changes mid-compute.

### Tool pattern (unchanged)

Each tool stays `logic.js` (pure, framework-free, the unit under test) + a thin
`.jsx`. Workers import the pure logic and call it; the logic never imports React
or DOM APIs, so it is testable in isolation and reusable from both the worker and
(for small inputs) directly.

### File structure

```
src/
  hooks/
    useWorker.js                 # generic worker harness (run + progress + cleanup)
  workers/
    diff.worker.js               # imports diff logic, runs off-thread
    filehash.worker.js           # streams a File through incremental SHA-256
  tools/
    jwt/      { logic.js, Jwt.jsx }
    diff/     { logic.js, Diff.jsx }
    cron/     { logic.js, Cron.jsx }
    filehash/ { logic.js, FileHash.jsx }
  lib/
    sha256.js                    # incremental SHA-256 (create/update/finalize)
    base64url.js                 # base64url <-> bytes/string helpers (shared by jwt)
  tools.config.js                # +4 entries, +category field on every entry
  components/Sidebar.jsx         # grouped rendering by category
tests/
  diff.test.js
  cron.test.js
  jwt.test.js
  sha256.test.js
```

`src/lib/` is new: shared pure utilities that more than one tool/worker needs.

## Tools

### 1. JWT decoder + verifier (`src/tools/jwt/`)

- `logic.js`:
  - `decodeJwt(token)` → splits on `.`, base64url-decodes header + payload,
    `JSON.parse` each, returns `{ ok, header, payload, signature, parts }` or an
    error with which part failed.
  - `describeClaims(payload)` → maps `exp`/`iat`/`nbf` to human dates and a
    status (`valid` / `expired` / `not-yet-valid`) using current time.
  - `verifyJwt(token, key)` (async) → reconstructs the signing input
    (`header.payload`), maps the `alg` header to a Web Crypto algorithm, imports
    the key, and `crypto.subtle.verify`s the signature:
    - **HS256/384/512** — `importKey('raw', utf8(secret), {name:'HMAC', hash})`.
    - **RS256/384/512** — `importKey('spki', derFromPem(publicKeyPem),
      {name:'RSASSA-PKCS1-v1_5', hash})`.
    - **ES256/384** — `importKey('spki', der, {name:'ECDSA', namedCurve})`;
      convert the JOSE (r‖s) signature to the format `verify` expects.
    - Unsupported `alg` → a clear "unsupported algorithm" result, not a throw.
  - Uses `src/lib/base64url.js`.
- `Jwt.jsx`: token textarea (live decode), pretty header + payload, a claims
  table with expiry countdown, and an optional secret/public-key field; when a
  key is present it shows **signature: valid / invalid / unsupported**. Persists
  token + key via `usePersistentState`. `copyValue` = the decoded payload JSON.

### 2. Text Diff (`src/tools/diff/` + `src/workers/diff.worker.js`)

- `logic.js`:
  - `diffLines(a, b)` → LCS over lines, returns ordered ops
    `[{ type: 'eq'|'add'|'del', text }]`.
  - `diffWords(aLine, bLine)` → word-level LCS for intra-line highlighting on
    changed pairs.
  - `summarize(ops)` → `{ added, removed }` counts.
- `diff.worker.js`: receives `{ a, b, mode }`, calls the logic, posts the ops
  back. (Word-diff of changed lines is computed in the worker too.)
- `Diff.jsx`: two textareas (before / after), a side-by-side ⇄ inline toggle,
  colored adds/dels with optional word highlights, and the add/remove counts.
  Calls the worker through `useWorker`; persists both inputs. `copyValue` = a
  unified-diff-style text rendering of the ops.

### 3. Cron explainer (`src/tools/cron/`)

- `logic.js`:
  - `parseCron(expr)` → validates 5 fields (minute, hour, day-of-month, month,
    day-of-week); each field supports `*`, `*/n`, `a-b`, `a,b,c`, and
    month/day names; returns a normalized field model or a field-specific error.
  - `describeCron(model)` → plain-English summary ("At 02:30, Monday–Friday").
  - `nextRuns(model, fromDate, count)` → steps forward minute-by-minute (capped,
    e.g. ≤ ~5 years of minutes) collecting the next `count` matching times.
- `Cron.jsx`: expression input (live), the English description, and the next 5
  run times (local + UTC). Persists input. `copyValue` = description + next runs.

### 4. File hash (`src/tools/filehash/` + `src/workers/filehash.worker.js` + `src/lib/sha256.js`)

- `src/lib/sha256.js`: a pure incremental SHA-256 with
  `createSha256()` → `{ update(uint8), finalize() → hex }`, processing 512-bit
  blocks; buffers partial blocks across `update` calls. Self-contained, no deps.
- `filehash.worker.js`: receives a `File`/`Blob`, reads it via a stream / sliced
  chunks (e.g. 1 MiB), feeds each chunk to `update`, posts `progress` after each
  chunk (bytesProcessed / totalBytes), and posts the final hex on `finalize`.
- `FileHash.jsx`: a drag-and-drop / file-picker dropzone, a live progress bar,
  the resulting SHA-256, file name + size. Uses `useWorker`. `copyValue` = hash.

## Sidebar categories

- `tools.config.js`: each entry gains `category`. Grouping:
  - **Convert & Format** — json, base64, url, timestamp, color, textcase
  - **Inspect & Test** — regex, jwt, diff, cron
  - **Hash** — hash, filehash
  - **About** — about
- `Sidebar.jsx`: render tools grouped by category with a small header per group,
  preserving the existing active-item highlight. The search filter still matches
  across all tools; groups with no matches are hidden while searching. Ctrl+K
  behavior unchanged.

## Testing

- Add Vitest as a dev dependency; `package.json` gets `"test": "vitest run"`.
- Suites (pure logic only):
  - `sha256.test.js` — known vectors: `""` →
    `e3b0c442...b855`, `"abc"` →
    `ba7816bf...f20015ad`, plus a multi-chunk input to exercise block buffering.
  - `diff.test.js` — identical inputs (all `eq`), pure insert, pure delete, and a
    mixed change; assert op sequence and counts.
  - `cron.test.js` — `*/15 * * * *` description + next runs; named days
    (`0 9 * * MON-FRI`); an invalid field returns an error.
  - `jwt.test.js` — decode a known token's header/payload; malformed token errors;
    `describeClaims` flags an expired `exp`.
- Tool components and workers are verified manually in the browser, consistent
  with the base app.

## Deployment (closing step)

1. Commit the pending About tool, the `useInstallPrompt` hook, and `docs/devlogs/`.
2. `npm run build` clean (service worker + manifest present).
3. Rename branch `master` → `main`; create the `devbox` GitHub repo; push.
4. Enable Pages → Source = GitHub Actions; confirm the workflow deploys.
5. Verify on the live URL: all tools work, deep links load, theme + persistence
   work, and the app loads offline. Put the real URL into `README.md`.

## Phasing

Each phase ends with something demonstrable; build one at a time.

- **Phase A — Worker harness + Text Diff:** `useWorker`, `diff/logic.js`,
  `diff.worker.js`, `Diff.jsx`, diff tests, register tool. Demo: live diffing
  off-thread.
- **Phase B — File hash + incremental SHA-256:** `lib/sha256.js` + tests,
  `filehash.worker.js`, `FileHash.jsx`, register. Demo: drag a large file, watch
  real progress, get a correct hash.
- **Phase C — JWT:** `lib/base64url.js`, `jwt/logic.js` + tests, `Jwt.jsx`,
  register. Demo: decode + verify a signed token.
- **Phase D — Cron + sidebar categories:** `cron/logic.js` + tests, `Cron.jsx`,
  add `category` to config, grouped `Sidebar.jsx`. Demo: 13 tools grouped, cron
  explains + predicts.
- **Phase E — Ship:** commit pending work, deploy live, verify, update README.
```
