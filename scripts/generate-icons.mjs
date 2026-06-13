// Generates solid brand-color PWA icons with a white square "box" frame.
// Zero dependencies — uses only Node built-ins (fs, zlib). Run: node scripts/generate-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const crcTable = (() => {
  const t = []
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function makePng(size) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type: truecolor RGB
  const rowLen = size * 3
  const raw = Buffer.alloc((rowLen + 1) * size)
  const bg = [47, 111, 235] // #2f6feb
  const fg = [255, 255, 255]
  const lo = Math.floor(size * 0.3)
  const hi = Math.floor(size * 0.7)
  const band = Math.max(2, Math.floor(size * 0.06))
  for (let y = 0; y < size; y++) {
    raw[y * (rowLen + 1)] = 0 // filter byte 0 (none) per scanline
    for (let x = 0; x < size; x++) {
      const inSquare = x >= lo && x < hi && y >= lo && y < hi
      const inInner = x >= lo + band && x < hi - band && y >= lo + band && y < hi - band
      const isFrame = inSquare && !inInner
      const [r, g, b] = isFrame ? fg : bg
      const off = y * (rowLen + 1) + 1 + x * 3
      raw[off] = r
      raw[off + 1] = g
      raw[off + 2] = b
    }
  }
  const idat = deflateSync(raw)
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

mkdirSync('public', { recursive: true })
writeFileSync('public/pwa-192.png', makePng(192))
writeFileSync('public/pwa-512.png', makePng(512))
console.log('Wrote public/pwa-192.png and public/pwa-512.png')
