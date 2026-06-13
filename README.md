# DevBox

One fast, offline, ad-free toolbox for everyday developer utilities. Every tool
runs entirely in your browser using native APIs — **zero tracking, zero external
calls, zero cost.**

**Live:** _coming soon_ — `https://<user>.github.io/devbox/`

## Tools

| Tool | What it does |
|------|--------------|
| **JSON Formatter** | Pretty-print + validate, inline errors with line numbers |
| **Base64** | Encode/decode, direction auto-detected |
| **URL** | Encode/decode, direction auto-detected |
| **Regex Tester** | Live match highlighting, `g`/`i`/`m` flags, match count |
| **Timestamp** | Unix ↔ human date, auto ms vs seconds |
| **Color Converter** | HEX ↔ RGB ↔ HSL with a live swatch |
| **Text Case** | camelCase, snake_case, PascalCase, kebab-case, UPPER_CASE, lower, Title |
| **Hash Generator** | SHA-1 / 256 / 384 / 512 via the Web Crypto API |

## Why

- **All in one place** — no more juggling ten bookmarked single-purpose sites.
- **Private & offline** — installable PWA, no ads, no analytics, works with no network.
- **Live results** — everything updates as you type; no submit button anywhere.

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
Register one entry in `src/tools.config.js` and it shows up in the sidebar,
router, and search automatically.

## License

MIT
