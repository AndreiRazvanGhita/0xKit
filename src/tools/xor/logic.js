import { bytesToText, printableRatio } from '../../lib/bytes.js'

// Try all 256 single-byte keys, returning candidates sorted by how printable
// the result is (most likely plaintext first).
export function singleByteBruteforce(bytes) {
  const out = []
  for (let key = 0; key < 256; key++) {
    const dec = new Uint8Array(bytes.length)
    for (let i = 0; i < bytes.length; i++) dec[i] = bytes[i] ^ key
    out.push({ key, text: bytesToText(dec), printable: printableRatio(dec) })
  }
  return out.sort((a, b) => b.printable - a.printable)
}
