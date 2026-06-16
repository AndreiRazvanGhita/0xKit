# 0xKit

A fast, offline, zero-trust **CTF field kit**. Paste challenge data — ciphertext,
encodings, hashes, suspicious files — and crack it entirely in your browser.
**Zero tracking, zero external calls, nothing you touch ever leaves your machine.**

**Live:** https://andreirazvanghita.github.io/0xKit/

---

## What it is

0xKit is a single-page web app for the grind of a CTF: recon, classical and
modern crypto, encodings, and file forensics — all in one place, all client-side.
It installs as a PWA and works with no network at all, which matters when you're
poking at competition data you'd rather not paste into a random website.

The centerpiece is a **chainable operation pipeline**: instead of one tool per
page, you stack operations into a recipe and each step feeds the next (From
Base64 → From Hex → XOR …). Every operation speaks one language — raw bytes — so
a gzip blob survives the chain instead of getting mangled. When you don't know
what you're looking at, **Magic** tries a pile of decodes, scores each result on
how much it looks like real data, and hands you the ranked chains.

## Tools

| Category | Tools |
|----------|-------|
| **Pipeline** | Chain encode/decode/crypto/compression/hashing operations into a recipe; **Magic** auto-detects the likely decode chain and loads it for you |
| **Crypto** | **Cipher Solver** — Caesar/ROT brute-force, frequency analysis, Vigenère with index-of-coincidence key-length guessing · **XOR Brute-Force** — all 256 single-byte keys ranked by printability |
| **Encoding** | **Base64** and **URL** encode/decode, direction auto-detected |
| **Forensics** | **File Inspector** — magic-byte type detection, hex dump, strings (offline, nothing uploaded) · **Hash Identifier** — name the algorithm from a digest's shape · **File Hash** and **Hash Generator** |
| **Recon** | **JWT Decoder** · **Regex Tester** (live match highlighting) · **Text Diff** · **Timestamp** converter |

Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to jump to any tool.

## Why it's interesting

- **Zero runtime dependencies.** React + Vite and plain CSS — no UI library, no
  router, no tool-logic packages. Everything is hand-rolled.
- **Hand-rolled hashing.** MD5, SHA-1, and SHA-256 implemented from scratch — no
  Web Crypto dependency for the legacy algorithms CTFs actually throw at you.
- **A real pipeline engine.** Operations compose into a recipe that runs as a
  single byte-level transform, off the main thread in a Web Worker.
- **The Magic detector.** Recursive, depth-limited scoring (printable ratio,
  entropy, dictionary words, file magic bytes, flag markers) ranks candidate
  decode chains.
- **Private & offline.** Installable PWA, no ads, no analytics, no network calls.

## Tech

- **React 18 + Vite** for the shell and build.
- **Plain CSS** with custom properties for the monochrome theme (dark/light).
- **Web Workers** for the pipeline, diff, and file-hash engines so the UI never
  blocks.
- **vite-plugin-pwa** for offline install and service-worker precaching.
- **Vitest** for the test suite (hashing, encodings, pipeline, magic, cipher,
  xor, forensics).

## Develop

```bash
npm install
npm run dev      # local dev server
npm run test     # run the Vitest suite
npm run build    # production build to dist/
npm run preview  # preview the production build (test PWA / offline)
```

## Project layout

```
src/
  components/      shell: Sidebar, Header, ToolLayout, line-icon set
  hooks/           usePersistentState, useWorker, useTheme, useInstallPrompt
  lib/             byte helpers, hand-rolled hashes, operation registry,
                   pipeline runner, Magic detector
  tools/           one folder per tool (pure logic.js + thin .jsx)
  workers/         pipeline / diff / filehash Web Workers
  styles/          theme + global CSS
  tools.config.js  single source of truth for the tool registry
tests/             Vitest specs
```

## Add a tool

Each tool is a folder in `src/tools/` (a pure `logic.js` + a thin `.jsx`).
Register one entry in `src/tools.config.js` (`id`, `name`, `icon`, `category`,
`component`) and it shows up in the sidebar, router, and search automatically.
`icon` is a key into the monochrome line-icon set in `src/components/icons.jsx`.

## License

MIT
