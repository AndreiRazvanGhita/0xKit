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
