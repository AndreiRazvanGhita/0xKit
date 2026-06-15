import { toBytes, bytesToText, bytesToHex, hexToBytes } from '../bytes.js'

// Helpers that take/return Uint8Array. Text-oriented codecs decode/encode at the
// boundary; binary-safe codecs (base64/hex/base32/base58/ascii85) work on bytes.

function toBase64(bytes) {
  let bin = ''
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}
function fromBase64(str) {
  const bin = atob(str.replace(/\s+/g, ''))
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function toBase32(bytes) {
  let bits = 0, value = 0, out = ''
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5 }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  while (out.length % 8) out += '='
  return out
}
function fromBase32(str) {
  const clean = str.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase()
  let bits = 0, value = 0
  const out = []
  for (const ch of clean) {
    const idx = B32.indexOf(ch)
    if (idx === -1) throw new Error('invalid base32 char')
    value = (value << 5) | idx; bits += 5
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8 }
  }
  return new Uint8Array(out)
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
function toBase58(bytes) {
  if (bytes.length === 0) return ''
  const digits = [0]
  for (const b of bytes) {
    let carry = b
    for (let i = 0; i < digits.length; i++) {
      carry += digits[i] << 8
      digits[i] = carry % 58
      carry = (carry / 58) | 0
    }
    while (carry) { digits.push(carry % 58); carry = (carry / 58) | 0 }
  }
  let out = ''
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) out += '1'
  for (let i = digits.length - 1; i >= 0; i--) out += B58[digits[i]]
  return out
}
function fromBase58(str) {
  const s = str.trim()
  if (!s) return new Uint8Array(0)
  const bytes = [0]
  for (const ch of s) {
    const val = B58.indexOf(ch)
    if (val === -1) throw new Error('invalid base58 char')
    let carry = val
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58
      bytes[i] = carry & 0xff
      carry >>= 8
    }
    while (carry) { bytes.push(carry & 0xff); carry >>= 8 }
  }
  for (let i = 0; i < s.length && s[i] === '1'; i++) bytes.push(0)
  return new Uint8Array(bytes.reverse())
}

function toAscii85(bytes) {
  let out = ''
  for (let i = 0; i < bytes.length; i += 4) {
    const n = Math.min(4, bytes.length - i)
    let num = 0
    for (let j = 0; j < 4; j++) num = num * 256 + (bytes[i + j] || 0)
    const group = [0, 0, 0, 0, 0]
    for (let j = 4; j >= 0; j--) { group[j] = num % 85; num = Math.floor(num / 85) }
    for (let j = 0; j < n + 1; j++) out += String.fromCharCode(group[j] + 33)
  }
  return out
}
function fromAscii85(str) {
  let s = str.replace(/\s+/g, '')
  if (s.startsWith('<~')) s = s.slice(2)
  if (s.endsWith('~>')) s = s.slice(0, -2)
  const out = []
  let i = 0
  while (i < s.length) {
    if (s[i] === 'z') { out.push(0, 0, 0, 0); i++; continue }
    const group = []
    let j = 0
    for (; j < 5 && i < s.length; j++, i++) group.push(s.charCodeAt(i) - 33)
    const pad = 5 - j
    for (let k = 0; k < pad; k++) group.push(84)
    let num = 0
    for (let k = 0; k < 5; k++) num = num * 85 + group[k]
    const b = [(num / 16777216) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff]
    for (let k = 0; k < 4 - pad; k++) out.push(b[k])
  }
  return new Uint8Array(out)
}

function toBinary(bytes) {
  return Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join(' ')
}
function fromBinary(str) {
  const groups = str.trim().split(/\s+/).filter(Boolean)
  return new Uint8Array(groups.map((g) => {
    const n = parseInt(g, 2)
    if (Number.isNaN(n)) throw new Error('invalid binary group')
    return n & 0xff
  }))
}
function toDecimal(bytes) { return Array.from(bytes).join(' ') }
function fromDecimal(str) {
  const groups = str.trim().split(/\s+/).filter(Boolean)
  return new Uint8Array(groups.map((g) => {
    const n = parseInt(g, 10)
    if (Number.isNaN(n)) throw new Error('invalid decimal group')
    return n & 0xff
  }))
}

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-',
  5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
}
const UNMORSE = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]))
function toMorse(text) {
  return text.toUpperCase().split('').map((ch) => (ch === ' ' ? '/' : MORSE[ch] || '')).filter(Boolean).join(' ')
}
function fromMorse(code) {
  return code.trim().split(/\s+/).map((tok) => (tok === '/' ? ' ' : UNMORSE[tok] || '')).join('')
}

function rot47(bytes) {
  const out = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) {
    const c = bytes[i]
    out[i] = c >= 33 && c <= 126 ? 33 + ((c - 33 + 47) % 94) : c
  }
  return out
}

// Each op: run(bytes, params) -> Uint8Array. Encoders return the bytes of their
// text form so output/next-op sees the encoded string.
export const encodingOps = [
  { id: 'to-base64', name: 'To Base64', category: 'Encoding', params: [], run: (b) => toBytes(toBase64(b)) },
  { id: 'from-base64', name: 'From Base64', category: 'Encoding', params: [], run: (b) => fromBase64(bytesToText(b)) },
  { id: 'to-hex', name: 'To Hex', category: 'Encoding', params: [], run: (b) => toBytes(bytesToHex(b)) },
  { id: 'from-hex', name: 'From Hex', category: 'Encoding', params: [], run: (b) => hexToBytes(bytesToText(b)) },
  { id: 'to-binary', name: 'To Binary', category: 'Encoding', params: [], run: (b) => toBytes(toBinary(b)) },
  { id: 'from-binary', name: 'From Binary', category: 'Encoding', params: [], run: (b) => fromBinary(bytesToText(b)) },
  { id: 'to-decimal', name: 'To Decimal', category: 'Encoding', params: [], run: (b) => toBytes(toDecimal(b)) },
  { id: 'from-decimal', name: 'From Decimal', category: 'Encoding', params: [], run: (b) => fromDecimal(bytesToText(b)) },
  { id: 'to-base32', name: 'To Base32', category: 'Encoding', params: [], run: (b) => toBytes(toBase32(b)) },
  { id: 'from-base32', name: 'From Base32', category: 'Encoding', params: [], run: (b) => fromBase32(bytesToText(b)) },
  { id: 'to-base58', name: 'To Base58', category: 'Encoding', params: [], run: (b) => toBytes(toBase58(b)) },
  { id: 'from-base58', name: 'From Base58', category: 'Encoding', params: [], run: (b) => fromBase58(bytesToText(b)) },
  { id: 'to-ascii85', name: 'To ASCII85', category: 'Encoding', params: [], run: (b) => toBytes(toAscii85(b)) },
  { id: 'from-ascii85', name: 'From ASCII85', category: 'Encoding', params: [], run: (b) => fromAscii85(bytesToText(b)) },
  { id: 'url-encode', name: 'URL Encode', category: 'Encoding', params: [], run: (b) => toBytes(encodeURIComponent(bytesToText(b))) },
  { id: 'url-decode', name: 'URL Decode', category: 'Encoding', params: [], run: (b) => toBytes(decodeURIComponent(bytesToText(b))) },
  { id: 'to-morse', name: 'To Morse', category: 'Encoding', params: [], run: (b) => toBytes(toMorse(bytesToText(b))) },
  { id: 'from-morse', name: 'From Morse', category: 'Encoding', params: [], run: (b) => toBytes(fromMorse(bytesToText(b))) },
  { id: 'rot47', name: 'ROT47', category: 'Encoding', params: [], run: (b) => rot47(b) },
]
