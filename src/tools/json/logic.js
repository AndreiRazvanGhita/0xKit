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
  // Some engines report the line directly, e.g. "...(line 3 column 5)".
  const lineMatch = /line (\d+)/.exec(err.message)
  if (lineMatch) return Number(lineMatch[1])
  // Older format: "...at position N" — derive the line from the byte offset.
  const posMatch = /position (\d+)/.exec(err.message)
  if (posMatch) {
    const pos = Number(posMatch[1])
    return input.slice(0, pos).split('\n').length
  }
  return null
}
