# 0xKit — CTF Field Kit Reprofile — Design Spec

**Date:** 2026-06-15
**Status:** Approved (pending user spec review)
**Supersedes:** the pending Phase E of `2026-06-14-devbox-power-tools.md` (deploy moves to the end of this plan)
**Builds on:** the existing app (React + Vite, zero runtime deps, PWA, `useWorker` harness, hand-rolled SHA-256, Vitest)

## Summary

Reprofile DevBox — a generic developer toolbox — into **0xKit**, an offline,
zero-trust **CTF field kit** for recon, cryptography, and forensics. This is a
re-centering of the app's identity, interaction model, and tool set, not an
additive section. The headline change is a new **chainable operation pipeline**
(a CyberChef-style "recipe" with a scoring-based "Magic" auto-detector) backed by
a bytes-first operation registry that runs off-thread in a Web Worker. Around it
sit standalone crypto/forensics tools that reuse the same operation logic. The
generic dev tools that don't serve CTF (JSON formatter, Color converter, Cron
explainer) are removed. The work ends by deploying live to GitHub Pages.

## Motivation

The base app and power tools are solid but read as a generic dev toolbox. A CTF
focus gives the project a sharp identity and a genuinely harder engineering core:
a composable pipeline, a heuristic auto-detector, classical-crypto solvers, and a
forensics surface — all offline, in-browser, zero-dependency. The "offline /
nothing leaves your machine" property, which was a nice-to-have for dev tools, is
a real value proposition for CTF: competitors routinely handle challenge
artifacts they should not paste into arbitrary web services.

## Locked decisions

| Decision | Choice |
|---|---|
| Product name | **0xKit** (GitHub repo may remain `devbox`) |
| Core interaction model | Add a chainable operation **pipeline** as the flagship, keep standalone tools too |
| Operation domains | All four: Encoding, Classical crypto, Compression, Hashing/forensics |
| Generic dev tools | **Drop** json, color, cron entirely (remain in git history) |
| Canonical pipeline data type | `Uint8Array` (bytes-first), with text/hex view helpers |
| Heavy compute | Runs in a Web Worker via the existing `useWorker` harness |
| Tests | Vitest over all pure logic (engine, operations, magic, solvers, hashes) |
| Dependencies | Still zero runtime/tool-logic npm packages; Vitest dev-only |
| Closing step | Deploy live to GitHub Pages and verify |

## Architecture

### Operation registry (`src/lib/operations/`)

The atom of the system. Every operation is a plain object:

```js
{
  id: 'from-base64',
  name: 'From Base64',
  category: 'Encoding',
  params: [ /* declarative param descriptors, see below */ ],
  run(bytes, params) { /* returns Uint8Array */ }
}
```

- **Canonical type is `Uint8Array`.** Operations take bytes and return bytes.
  String-oriented operations decode/encode at their own boundary
  (`TextDecoder`/`TextEncoder`). Bytes-first is deliberate: it keeps binary data
  (inflate output, XOR on raw bytes, non-UTF-8 cipher text) intact instead of
  corrupting it by round-tripping through JS strings.
- **Params are declarative** so the UI can render them generically:
  `{ name, type: 'string'|'number'|'select'|'bytes', default, options? }`.
- Operations are grouped by `category`: `Encoding`, `Crypto`, `Compression`,
  `Hashing`, `Utility`.
- The registry exports a flat `operations` array plus an `byId` lookup. Each
  operation lives in a category file (`encoding.js`, `crypto.js`,
  `compression.js`, `hashing.js`, `utility.js`) re-exported from
  `operations/index.js`.

Operations never import React or touch the DOM, so they are unit-testable in
isolation and callable from both the worker and (for small inputs) the main
thread.

### Pipeline engine (`src/lib/pipeline.js`)

- `runPipeline(inputBytes, steps)` where `steps` is
  `[{ opId, params }, ...]`. Runs each operation in order, threading bytes
  through. Returns `{ ok, output, perStep: [{ opId, ok, output, error }], error }`
  so the UI can show where a chain broke. Pure and synchronous (the worker
  provides async/off-thread execution).
- A step error stops the chain but the engine still returns the partial
  per-step results up to the failure.

### Magic auto-detector (`src/lib/magic.js`)

- `detect(bytes, { depth })` tries a curated set of candidate "decode"
  operations against the input, **scores** each resulting output, and returns a
  ranked list of `{ steps, score, output, reasons }`.
- **Scoring heuristics** (pure, individually testable):
  - printable-ASCII ratio,
  - Shannon entropy (low-ish entropy after decode is a good sign; ~8 bits/byte
    suggests still-encoded/encrypted),
  - common-English / dictionary word hits (small embedded word list),
  - known **file magic bytes** (PNG, GZIP `1f 8b`, ZIP `PK`, PDF `%PDF`, ELF),
  - explicit **flag markers** (`flag{`, `CTF{`, `FLAG{`) — large score boost.
- Recursive to a small `depth` (e.g. 2–3): if a decode yields something that
  still looks encoded, try decoding again. Capped to stay fast and avoid
  blow-up.
- Used both by the Pipeline UI ("suggest next step") and the standalone
  Encoding/recon flows.

### Heavy compute in a Web Worker

- `src/workers/pipeline.worker.js` imports the engine + registry and runs
  `runPipeline` / `detect` off the main thread, posting progress for
  long operations (single-byte XOR brute = 255 passes, frequency analysis,
  recursive magic). Uses the existing `{ id, type, ... }` message protocol and
  the `useWorker` hook unchanged.

### Standalone tools (thin wrappers over the same logic)

Each reuses operation functions directly so there is no logic duplication:

- **Cipher Solver** (`src/tools/cipher/`) — Caesar/ROT-n (with brute-force table),
  Atbash, Vigenère (encrypt/decrypt + key-length guess via index of
  coincidence / Kasiski), with a frequency readout.
- **XOR Tool** (`src/tools/xor/`) — XOR against a key (hex/ascii) and
  single-byte brute-force showing the most printable candidates.
- **File Inspector** (`src/tools/fileinspect/`) — drag a file: magic-byte file
  type detection, a hex viewer (offset / hex / ascii columns), and a strings
  extractor (printable runs ≥ n). Streams via worker for large files.
- **Hash ID** (`src/tools/hashid/`) — identify likely hash type(s) from a
  digest's length/charset (MD5, SHA-1, SHA-256, etc.).

### Kept-and-recategorized existing tools

`base64`, `url`, `hash`, `filehash`, `jwt`, `regex`, `diff`, `timestamp` stay and
are recategorized. **Removed for certain:** `json`, `color`, `cron`. **`textcase`
is a drop candidate** — its function (upper/lower/camel/snake) is absorbed by the
pipeline's Utility change-case operations, so it is removed too unless the user
wants it kept as a standalone. (Treated as removed in the sidebar below.)

### New file structure (additions/changes)

```
src/
  lib/
    operations/
      index.js          # flat `operations` array + `byId`
      encoding.js       # base64/32/58, hex, binary, decimal, ascii85, url, html, morse, rot47
      crypto.js         # xor, caesar/rot-n, atbash, vigenere, railfence, frequency
      compression.js    # gzip/zlib/raw inflate via DecompressionStream
      hashing.js        # md5, sha1, sha256 compute (reuses lib/sha256.js)
      utility.js        # reverse, take/drop bytes, find/replace, change case, to-upper/lower
    pipeline.js         # runPipeline(input, steps)
    magic.js            # detect(bytes, {depth}) + scoring helpers
    md5.js              # hand-rolled MD5 (needed; not in Web Crypto)
    sha1.js             # hand-rolled SHA-1 (needed; not reliably in Web Crypto for our use)
    bytes.js            # shared byte<->text<->hex view helpers
  workers/
    pipeline.worker.js  # runs engine + magic off-thread
  tools/
    pipeline/   { Pipeline.jsx }            # recipe builder + magic
    cipher/     { Cipher.jsx, logic.js }
    xor/        { Xor.jsx, logic.js }
    fileinspect/{ FileInspect.jsx, logic.js }
    hashid/     { HashId.jsx, logic.js }
  tools.config.js       # new categories, drops json/color/cron, adds new tools
  components/Sidebar.jsx # unchanged logic (already category-grouped)
tests/
  operations.test.js    # round-trips + known vectors per operation
  pipeline.test.js       # multi-step chains, error propagation
  magic.test.js          # scoring + end-to-end detect on known blobs
  cipher.test.js         # known-plaintext recovery (caesar, vigenere)
  md5.test.js, sha1.test.js  # known vectors
  hashid.test.js
```

## Sidebar / categories (new)

`tools.config.js` (single source of truth) is rewritten. `category` order drives
sidebar group order; first entry remains the router default.

- **Pipeline** — `pipeline` (Recipe + Magic in one tool)
- **Crypto** — `cipher`, `xor`
- **Encoding** — `base64`, `url` (quick standalone encoders)
- **Forensics** — `fileinspect`, `hashid`, `filehash`, `hash`
- **Recon** — `jwt`, `regex`, `diff`, `timestamp`
- **About** — `about` (rewritten for 0xKit; kept first as router default)

(The Pipeline tool itself exposes every encoding/crypto operation, so the
standalone Encoding category stays intentionally small — base64/url are kept as
fast one-shot conveniences.)

## What native browser APIs make feasible (zero-dep)

- **Encodings:** `atob`/`btoa`, `TextEncoder`/`TextDecoder`, manual hex/binary;
  base32/base58/ascii85/morse are small pure functions.
- **Compression:** `DecompressionStream('gzip'|'deflate'|'deflate-raw')` for real
  inflate — no library.
- **SHA-256:** existing `src/lib/sha256.js`. **SHA-512** via `crypto.subtle`.
- **MD5 / SHA-1:** not in Web Crypto for our streaming/offline needs → hand-rolled
  in `lib/md5.js` / `lib/sha1.js` (same approach as the SHA-256 work).
- **Classical crypto / frequency / magic scoring:** pure JS.

Out of scope (too heavy for zero-dep in-browser, explicitly excluded): RSA/
big-integer attacks, AES, full steganography (LSB image manipulation), PCAP
parsing. These can be a later spec if wanted.

## Testing

Vitest, pure logic only (components/workers verified manually in-browser):

- `operations.test.js` — each encoding round-trips (`to`∘`from` == identity on
  sample data); known vectors for hex/base64/base32/morse; XOR and ROT-n
  correctness; inflate of a known gzip blob.
- `pipeline.test.js` — a 3-step chain produces expected output; a failing middle
  step reports `ok:false` with partial per-step results.
- `magic.test.js` — scoring helpers (entropy of `"aaaa"` low vs random high;
  printable ratio; flag marker boost); `detect` on a base64-of-gzip-of-text blob
  returns the right step chain at top rank.
- `cipher.test.js` — Caesar shift recovered by brute table; Vigenère decrypt with
  known key; key-length guess returns the true length for a sample.
- `md5.test.js` / `sha1.test.js` — known vectors (`""`, `"abc"`).
- `hashid.test.js` — a 32-hex string flags MD5; 40-hex flags SHA-1; 64-hex SHA-256.

## Reprofile shell (identity work)

- **Rename** product to **0xKit** across the UI shell (header/title, document
  title, manifest `name`/`short_name`, theme retains the existing dark accent).
- **Rewrite About** for the CTF identity (offline, zero-trust, pipeline-first;
  keep the PWA install button and `useInstallPrompt`).
- **Drop** json/color/cron: remove their imports/entries from `tools.config.js`
  and delete their tool folders (history preserves them).
- **README + devlogs** updated to reflect 0xKit. The pending devlog/About commit
  from the old Phase E folds into Phase 6 here.

## Deployment (closing step)

1. Ensure About + devlogs committed.
2. `npm run build` clean (service worker + manifest present, worker chunks
   emitted).
3. Rename branch `master` → `main`; ensure the `devbox` GitHub repo exists; push.
4. Enable Pages → Source = GitHub Actions; confirm the workflow deploys.
5. Verify on the live URL: pipeline runs, magic detects, standalone tools work,
   deep links + theme + persistence work, loads offline. Put the real URL in
   `README.md`.

## Phasing

Each phase ends with something demonstrable; build one at a time with a
go-ahead gate between phases.

- **Phase 1 — Operation registry + pipeline engine (core, no UI):** `bytes.js`,
  `operations/*` (all four domains), `lib/md5.js`, `lib/sha1.js`, `pipeline.js`,
  plus `operations.test.js`, `pipeline.test.js`, `md5/sha1` tests. Demo: tests
  green proving the whole operation library + engine work headlessly.
- **Phase 2 — Pipeline UI + worker:** `pipeline.worker.js`, `Pipeline.jsx`
  (input pane, recipe add/reorder/param-edit, live output with text/hex toggle),
  register tool. Demo: build a base64→hex→XOR recipe in the browser, watch live
  output off-thread.
- **Phase 3 — Magic auto-detector:** `magic.js` + `magic.test.js`, wire the
  Magic button + suggestions into the Pipeline UI and worker. Demo: paste a
  base64-of-gzip blob, hit Magic, get the ranked decode chain.
- **Phase 4 — Standalone crypto tools:** `cipher/`, `xor/` (+ tests). Demo:
  solve a Caesar/Vigenère and brute an XOR without building a recipe.
- **Phase 5 — Forensics tools:** `fileinspect/` (magic bytes + hex viewer +
  strings) and `hashid/` (+ tests). Demo: drop a file, see its type/hex/strings;
  identify a hash.
- **Phase 6 — Reprofile shell:** rename to 0xKit, rewrite About, drop
  json/color/cron, recategorize sidebar, update README + devlogs. Demo: the app
  presents as 0xKit with CTF categories and no leftover dev tools.
- **Phase 7 — Ship:** deploy live, verify, update README URL.
