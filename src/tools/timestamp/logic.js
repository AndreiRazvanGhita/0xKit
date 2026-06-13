// If input is all digits, treat as a Unix timestamp (auto seconds vs ms by length)
// and produce a human date. Otherwise parse as a date string and produce both
// seconds and ms timestamps.
export function convertTimestamp(input) {
  const trimmed = input.trim()
  if (!trimmed) return { mode: null, output: '' }

  if (/^\d+$/.test(trimmed)) {
    const isMs = trimmed.length >= 12
    const ms = isMs ? Number(trimmed) : Number(trimmed) * 1000
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) return { mode: 'error', output: 'Out of range' }
    return {
      mode: 'to-date',
      unit: isMs ? 'milliseconds' : 'seconds',
      output: [
        `Local: ${date.toString()}`,
        `UTC:   ${date.toUTCString()}`,
        `ISO:   ${date.toISOString()}`,
      ].join('\n'),
    }
  }

  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return { mode: 'error', output: 'Unrecognized date' }
  return {
    mode: 'to-unix',
    output: [
      `Seconds:      ${Math.floor(date.getTime() / 1000)}`,
      `Milliseconds: ${date.getTime()}`,
    ].join('\n'),
  }
}

export function nowTimestamp() {
  return String(Math.floor(Date.now() / 1000))
}
