// Identify likely hash algorithms from a digest's length and alphabet. Heuristic
// only — multiple algorithms share a length, so several candidates may return.
const HEX = /^[0-9a-fA-F]+$/

const BY_LENGTH = {
  32: ['MD5', 'MD4', 'NTLM'],
  40: ['SHA-1', 'RIPEMD-160'],
  56: ['SHA-224'],
  64: ['SHA-256', 'SHA3-256', 'BLAKE2s'],
  96: ['SHA-384'],
  128: ['SHA-512', 'SHA3-512', 'BLAKE2b'],
}

export function identifyHash(input) {
  const s = input.trim()
  if (!s || !HEX.test(s)) return []
  const names = BY_LENGTH[s.length]
  if (!names) return []
  return names.map((name) => ({ name, bits: s.length * 4 }))
}
