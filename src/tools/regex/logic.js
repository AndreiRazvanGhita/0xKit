// Compile the pattern and return matches + count. `flags` is a string like "gim".
// Always ensure global flag for counting/highlighting; report compile errors.
export function runRegex(pattern, flags, text) {
  if (!pattern) return { ok: true, count: 0, segments: [{ text, match: false }] }

  let re
  const effectiveFlags = flags.includes('g') ? flags : flags + 'g'
  try {
    re = new RegExp(pattern, effectiveFlags)
  } catch (err) {
    return { ok: false, error: err.message }
  }

  const segments = []
  let count = 0
  let last = 0
  for (const m of text.matchAll(re)) {
    const start = m.index
    const end = start + m[0].length
    if (start > last) segments.push({ text: text.slice(last, start), match: false })
    // guard against zero-length matches to avoid infinite empty highlights
    if (end === start) { continue }
    segments.push({ text: text.slice(start, end), match: true })
    count++
    last = end
  }
  if (last < text.length) segments.push({ text: text.slice(last), match: false })
  if (segments.length === 0) segments.push({ text, match: false })

  return { ok: true, count, segments }
}
