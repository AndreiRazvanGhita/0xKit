// Pretty-print + validate JSON. On error, derive a 1-based line number from the
// SyntaxError position so we can show it inline.
export function formatJson(input) {
  if (!input.trim()) return { ok: true, output: '' }
  try {
    const parsed = JSON.parse(input)
    return { ok: true, output: JSON.stringify(parsed, null, 2) }
  } catch (err) {
    const line = lineFromError(input, err)
    return { ok: false, error: err.message, line }
  }
}

function lineFromError(input, err) {
  const match = /position (\d+)/.exec(err.message)
  if (!match) return null
  const pos = Number(match[1])
  return input.slice(0, pos).split('\n').length
}
