// Canonical byte helpers for the operation pipeline. The pipeline's interchange
// type is Uint8Array; these convert to/from text and hex and measure output.
const _enc = new TextEncoder()

export function toBytes(input) {
  if (input instanceof Uint8Array) return input
  return _enc.encode(String(input))
}

export function bytesToText(bytes) {
  return new TextDecoder().decode(bytes)
}

export function bytesToHex(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += bytes[i].toString(16).padStart(2, '0')
  return s
}

export function hexToBytes(str) {
  const clean = str.replace(/\s+/g, '')
  if (clean.length % 2) throw new Error('hex length must be even')
  if (/[^0-9a-fA-F]/.test(clean)) throw new Error('invalid hex digit')
  const out = new Uint8Array(clean.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16)
  return out
}

// Fraction of bytes that are printable ASCII or common whitespace (tab/LF/CR).
export function printableRatio(bytes) {
  if (!bytes.length) return 0
  let p = 0
  for (const b of bytes) if (b === 9 || b === 10 || b === 13 || (b >= 32 && b <= 126)) p++
  return p / bytes.length
}
