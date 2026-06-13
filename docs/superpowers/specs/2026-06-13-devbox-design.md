# DevBox — Design Spec

**Date:** 2026-06-13
**Status:** Approved
**Category:** Stardance "Frictionless"

## Summary

DevBox is a single-page React app that bundles 8 everyday developer micro-tools
behind one sidebar. Click a tool, use it immediately; results update live on
every keystroke (no submit button anywhere). It is zero-cost, zero-dependency for
tool logic (native browser APIs only), zero-tracking, and works offline as a PWA.
Hosted free on GitHub Pages.

## Locked decisions

| Decision | Choice |
|---|---|
| Framework / build | React + Vite |
| Styling | Plain CSS with CSS custom properties for theming. No CSS modules, no UI library. |
| Tool routing | Hash routing (`/devbox/#/json`) via a small `useHashRoute` hook. No router library. Deep-linkable, refresh-safe, GitHub-Pages-safe. |
| Input persistence | localStorage per tool, via shared `usePersistentState` hook. |
| Theme | Dark + light toggle. Defaults to `prefers-color-scheme`, persisted, sets `data-theme` on `<html>`. |
| Repo / base URL | Repo `devbox` → Vite base `/devbox/`. |
| Tests | None. Manual browser verification at the end of each phase. |
| Hash tool | SHA-1 / SHA-256 / SHA-384 / SHA-512 selectable via dropdown (Web Crypto). |
| PWA | `vite-plugin-pwa`, `autoUpdate`, precache all assets, generated 192/512 icons. |
| Hosting | GitHub Pages via GitHub Actions, auto-deploy on push to `main`. |

## Architecture

- **`src/tools.config.js`** — single source of truth: array of
  `{ id, name, icon, component }`. Sidebar, router, and search all iterate this
  array. Adding a tool = one entry here + the tool folder; nothing else changes.
- **`src/App.jsx`** — owns `useHashRoute()`; resolves the active hash to a tool in
  the config and renders it. Unknown/empty hash → first tool.
- **`ToolLayout.jsx`** — `{ title, copyValue, children }`; consistent padding,
  title, body, and a `CopyButton` wired to the tool's primary output.
- **`CopyButton.jsx`** — `navigator.clipboard` with a "Copied!" flash.
- **Pure logic split** — each tool is a folder: `Tool.jsx` (thin UI) +
  `logic.js` (pure conversion functions). Keeps components small and logic
  readable/reusable even without a test suite.
- **Shared hooks** — `usePersistentState(key, initial)` (localStorage-backed
  `useState`), `useHashRoute()`, `useTheme()`.
- **Styling** — `theme.css` defines CSS variables (`--bg`, `--fg`, `--accent`,
  `--border`, …) on `:root` and `[data-theme="dark"]`; `global.css` holds layout
  and shared utility classes reused by all tools.

## Auto-detect heuristics

- **Base64** — attempt decode + round-trip / charset check; if it looks like
  valid Base64, decode, else encode. Show a small "detected: decode/encode" label.
- **URL** — presence of `%xx` escapes or reserved chars → decode, else encode.
  Show the detected direction.
- **Timestamp** — digit count (≈10 → seconds, ≈13 → milliseconds); show which was
  assumed.

## The 8 tools

1. **JSON formatter** — pretty-print + validate; inline error with line number.
2. **Base64** — encode/decode, auto-detect direction.
3. **URL** — encode/decode, auto-detect direction.
4. **Regex tester** — live match highlighting, g/i/m flag toggles, match count.
5. **Timestamp converter** — Unix ↔ human date, auto ms vs seconds.
6. **Color converter** — HEX ↔ RGB ↔ HSL with live swatch.
7. **Text case converter** — camelCase, snake_case, PascalCase, kebab-case,
   UPPER_CASE, lower case, Title Case.
8. **Hash generator** — Web Crypto, algorithm dropdown.

## The 3 QoL guarantees

1. All tools in one place — no switching between bookmarked sites.
2. Zero ads, zero tracking, works offline (PWA + service worker).
3. Live results as you type — no submit button anywhere.

## Phased build plan

Each phase ends with something demonstrable in a browser. Build one phase at a
time; wait for explicit go-ahead before each.

### Phase 1 — Devlog 1: skeleton + JSON, Base64, URL
- `package.json`, `vite.config.js` (base `/devbox/`), `index.html`, `.gitignore`
- `src/main.jsx`, `src/App.jsx`
- `src/tools.config.js` (3 entries)
- `src/components/Sidebar.jsx` (plain list), `Header.jsx` (title + theme toggle)
- `src/components/ToolLayout.jsx`, `CopyButton.jsx`
- `src/hooks/useHashRoute.js`, `usePersistentState.js`, `useTheme.js`
- `src/styles/global.css`, `src/styles/theme.css`
- `src/tools/json/JsonFormatter.jsx` + `logic.js`
- `src/tools/base64/Base64.jsx` + `logic.js`
- `src/tools/url/UrlCodec.jsx` + `logic.js`

**Demo:** `npm run dev` → sidebar with 3 working tools, hash deep-links,
dark/light toggle, live results, copy buttons, inputs survive refresh.

### Phase 2 — Devlog 2: Regex, Timestamp, Color, Text Case + sidebar search
- `Sidebar.jsx` → add search input + Ctrl+K focus + name filter
- `src/tools/regex/RegexTester.jsx` + `logic.js`
- `src/tools/timestamp/Timestamp.jsx` + `logic.js`
- `src/tools/color/ColorConverter.jsx` + `logic.js`
- `src/tools/textcase/TextCase.jsx` + `logic.js`
- `tools.config.js` → 4 new entries

**Demo:** 7 tools, searchable sidebar, Ctrl+K focuses search, instant filter.

### Phase 3 — Devlog 3: Hash + PWA + pre-launch polish
- `src/tools/hash/HashGenerator.jsx` + `logic.js` (algo dropdown)
- `vite.config.js` → add `vite-plugin-pwa` (manifest, icons, autoUpdate, precache)
- `public/` → `pwa-192.png`, `pwa-512.png`, `favicon.svg`
- polish: empty/placeholder states, keyboard hints, responsive sidebar collapse
- `tools.config.js` → 8th entry

**Demo:** all 8 tools; `npm run build && npm run preview` → installable PWA that
loads offline.

### Ship post — live deploy, README, retrospective
- `.github/workflows/deploy.yml` (Actions: build → deploy to Pages on push to main)
- `README.md` (features, screenshots, local dev, the 3 QoL points)
- live-URL verification + retro notes

**Demo:** live at `https://<user>.github.io/devbox/`.
