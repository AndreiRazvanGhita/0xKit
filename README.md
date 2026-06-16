# 0xKit

A fast, offline, zero-trust **CTF field kit**. Paste challenge data — ciphertext,
encodings, hashes, suspicious files — and crack it entirely in your browser.
**Zero tracking, zero external calls, nothing you touch ever leaves your machine.**

**Live:** _coming soon_ — `https://<user>.github.io/devbox/`

## Categories

| Category | Tools |
|----------|-------|
| **Pipeline + Magic** | Chain decode/encode operations into a recipe, or auto-detect an encoding with Magic |
| **Crypto** | Cipher Solver (classical ciphers), XOR Brute-Force |
| **Encoding** | Base64, URL encode/decode (direction auto-detected) |
| **Forensics** | File Inspector, Hash Identifier, File Hash, Hash Generator |
| **Recon** | JWT Decoder, Regex Tester, Text Diff, Timestamp |

## Why it's interesting

- **Zero runtime dependencies** — React + Vite and plain CSS, no UI library, no
  router, no tool-logic packages. Everything is hand-rolled.
- **Hand-rolled hashing** — MD5, SHA-1, and SHA-256 implemented from scratch (no
  Web Crypto dependency for the legacy algorithms CTFs actually throw at you).
- **A real pipeline engine** — compose operations into a recipe that runs as a
  single transform, with a Magic mode that auto-detects the likely encoding.
- **Private & offline** — installable PWA, no ads, no analytics, works with no
  network at all.

## Develop

```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run preview  # preview the production build (test PWA / offline)
```

Built with **React + Vite** and plain CSS — no UI library, no router, no
tool-logic dependencies.

## Add a tool

Each tool is a folder in `src/tools/` (a pure `logic.js` + a thin `.jsx`).
Register one entry in `src/tools.config.js` (id, name, icon, category, component)
and it shows up in the sidebar, router, and search automatically. The `icon` is a
key into the line-icon set in `src/components/icons.jsx`.

## License

MIT
