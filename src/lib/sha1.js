// Hand-rolled SHA-1 (RFC 3174). Input Uint8Array, output lowercase hex. No deps.
const rotl = (x, c) => (x << c) | (x >>> (32 - c))

export function sha1(bytes) {
  let h0 = 0x67452301, h1 = 0xefcdab89 | 0, h2 = 0x98badcfe | 0,
      h3 = 0x10325476, h4 = 0xc3d2e1f0 | 0
  const ml = bytes.length
  const withOne = ml + 1
  const padLen = (56 - (withOne % 64) + 64) % 64
  const total = withOne + padLen + 8
  const msg = new Uint8Array(total)
  msg.set(bytes)
  msg[ml] = 0x80
  const bitLen = ml * 8
  const hi = Math.floor(bitLen / 4294967296) >>> 0
  const lo = bitLen >>> 0
  msg[total - 8] = (hi >>> 24) & 0xff; msg[total - 7] = (hi >>> 16) & 0xff
  msg[total - 6] = (hi >>> 8) & 0xff; msg[total - 5] = hi & 0xff
  msg[total - 4] = (lo >>> 24) & 0xff; msg[total - 3] = (lo >>> 16) & 0xff
  msg[total - 2] = (lo >>> 8) & 0xff; msg[total - 1] = lo & 0xff

  const w = new Int32Array(80)
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = (msg[off + i * 4] << 24) | (msg[off + i * 4 + 1] << 16) |
             (msg[off + i * 4 + 2] << 8) | msg[off + i * 4 + 3]
    }
    for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1)
    let a = h0, b = h1, c = h2, d = h3, e = h4
    for (let i = 0; i < 80; i++) {
      let f, k
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999 }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1 }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc | 0 }
      else { f = b ^ c ^ d; k = 0xca62c1d6 | 0 }
      const t = (rotl(a, 5) + f + e + k + w[i]) | 0
      e = d; d = c; c = rotl(b, 30); b = a; a = t
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0
  }
  const word = (n) => (n >>> 0).toString(16).padStart(8, '0')
  return word(h0) + word(h1) + word(h2) + word(h3) + word(h4)
}
