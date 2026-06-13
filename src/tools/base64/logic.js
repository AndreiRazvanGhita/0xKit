// Auto-detect: if input looks like valid Base64 that decodes cleanly, decode it;
// otherwise encode it. UTF-8 safe via TextEncoder/TextDecoder.
const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/

export function convertBase64(input) {
  if (!input.trim()) return { direction: null, output: '' }

  const compact = input.replace(/\s+/g, '')
  if (looksLikeBase64(compact)) {
    try {
      return { direction: 'decode', output: decode(compact) }
    } catch {
      // fall through to encode
    }
  }
  return { direction: 'encode', output: encode(input) }
}

function looksLikeBase64(s) {
  return s.length >= 4 && s.length % 4 === 0 && BASE64_RE.test(s)
}

function encode(str) {
  const bytes = new TextEncoder().encode(str)
  let bin = ''
  bytes.forEach((b) => { bin += String.fromCharCode(b) })
  return btoa(bin)
}

function decode(b64) {
  const bin = atob(b64)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}
