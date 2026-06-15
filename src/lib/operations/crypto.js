import { toBytes, bytesToText, hexToBytes } from '../bytes.js'

function parseKey(key, format) {
  if (format === 'hex') return hexToBytes(key)
  return toBytes(key)
}

function xor(bytes, { key = '', format = 'utf8' }) {
  const k = parseKey(key, format)
  if (!k.length) return bytes
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) out[i] = bytes[i] ^ k[i % k.length]
  return out
}

function rotN(bytes, { n = 13 }) {
  const shift = ((Number(n) % 26) + 26) % 26
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    if (c >= 65 && c <= 90) out[i] = 65 + ((c - 65 + shift) % 26)
    else if (c >= 97 && c <= 122) out[i] = 97 + ((c - 97 + shift) % 26)
    else out[i] = c
  }
  return out
}

function atbash(bytes) {
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    if (c >= 65 && c <= 90) out[i] = 90 - (c - 65)
    else if (c >= 97 && c <= 122) out[i] = 122 - (c - 97)
    else out[i] = c
  }
  return out
}

export function vigenereText(text, key, decrypt) {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '')
  if (!k) return text
  let out = '', ki = 0
  for (const ch of text) {
    const code = ch.charCodeAt(0)
    const isUpper = code >= 65 && code <= 90
    const isLower = code >= 97 && code <= 122
    if (isUpper || isLower) {
      const base = isUpper ? 65 : 97
      let shift = k.charCodeAt(ki % k.length) - 65
      if (decrypt) shift = -shift
      out += String.fromCharCode(base + ((((code - base + shift) % 26) + 26) % 26))
      ki++
    } else out += ch
  }
  return out
}

function railfenceText(text, rails, decrypt) {
  rails = Number(rails)
  if (rails < 2) return text
  // Build the zig-zag rail index for each position.
  const pattern = []
  let r = 0, dir = 1
  for (let i = 0; i < text.length; i++) {
    pattern.push(r)
    if (r === 0) dir = 1
    else if (r === rails - 1) dir = -1
    r += dir
  }
  if (!decrypt) {
    let out = ''
    for (let rr = 0; rr < rails; rr++)
      for (let i = 0; i < text.length; i++) if (pattern[i] === rr) out += text[i]
    return out
  }
  // Decrypt: place chars back along the rails in pattern order.
  const idx = [...pattern.keys()].sort((a, b) => pattern[a] - pattern[b] || a - b)
  const out = new Array(text.length)
  for (let i = 0; i < text.length; i++) out[idx[i]] = text[i]
  return out.join('')
}

export const cryptoOps = [
  {
    id: 'xor', name: 'XOR', category: 'Crypto',
    params: [
      { name: 'key', type: 'string', default: '' },
      { name: 'format', type: 'select', options: ['utf8', 'hex'], default: 'utf8' },
    ],
    run: (b, p) => xor(b, p),
  },
  {
    id: 'rot-n', name: 'ROT-N (Caesar)', category: 'Crypto',
    params: [{ name: 'n', type: 'number', default: 13 }],
    run: (b, p) => rotN(b, p),
  },
  { id: 'atbash', name: 'Atbash', category: 'Crypto', params: [], run: (b) => atbash(b) },
  {
    id: 'vigenere', name: 'Vigenère', category: 'Crypto',
    params: [
      { name: 'key', type: 'string', default: 'KEY' },
      { name: 'mode', type: 'select', options: ['encrypt', 'decrypt'], default: 'decrypt' },
    ],
    run: (b, p) => toBytes(vigenereText(bytesToText(b), p.key || '', p.mode === 'decrypt')),
  },
  {
    id: 'railfence', name: 'Rail Fence', category: 'Crypto',
    params: [
      { name: 'rails', type: 'number', default: 3 },
      { name: 'mode', type: 'select', options: ['encrypt', 'decrypt'], default: 'decrypt' },
    ],
    run: (b, p) => toBytes(railfenceText(bytesToText(b), p.rails ?? 3, p.mode === 'decrypt')),
  },
]
