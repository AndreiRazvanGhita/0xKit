import { vigenereText } from '../../lib/operations/crypto.js'

// All 26 Caesar shifts of the input, so the reader can eyeball the plaintext.
export function caesarTable(text) {
  const rows = []
  for (let n = 0; n < 26; n++) {
    let out = ''
    for (const ch of text) {
      const c = ch.charCodeAt(0)
      if (c >= 65 && c <= 90) out += String.fromCharCode(65 + ((c - 65 + n) % 26))
      else if (c >= 97 && c <= 122) out += String.fromCharCode(97 + ((c - 97 + n) % 26))
      else out += ch
    }
    rows.push({ n, text: out })
  }
  return rows
}

// Letter frequency (A–Z), descending by count.
export function frequency(text) {
  const counts = {}
  for (const ch of text.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') counts[ch] = (counts[ch] || 0) + 1
  }
  return Object.entries(counts)
    .map(([letter, count]) => ({ letter, count }))
    .sort((a, b) => b.count - a.count)
}

export function vigenereDecrypt(text, key) {
  return vigenereText(text, key, true)
}

// Index of coincidence for a string of letters.
function ic(letters) {
  const n = letters.length
  if (n < 2) return 0
  const counts = {}
  for (const c of letters) counts[c] = (counts[c] || 0) + 1
  let sum = 0
  for (const k in counts) sum += counts[k] * (counts[k] - 1)
  return sum / (n * (n - 1))
}

// Guess Vigenère key length by average IC of each candidate period's columns.
// English plaintext IC ≈ 0.066; the true period scores highest.
export function guessKeyLength(text, maxLen = 12) {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, '')
  const scores = []
  for (let len = 1; len <= maxLen; len++) {
    let total = 0
    for (let i = 0; i < len; i++) {
      let col = ''
      for (let j = i; j < letters.length; j += len) col += letters[j]
      total += ic(col)
    }
    scores.push({ len, ic: total / len })
  }
  return scores.sort((a, b) => b.ic - a.ic)
}
