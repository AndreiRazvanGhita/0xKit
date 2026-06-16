const SIGNATURES = [
  { sig: [0x89, 0x50, 0x4e, 0x47], label: 'PNG image' },
  { sig: [0xff, 0xd8, 0xff], label: 'JPEG image' },
  { sig: [0x47, 0x49, 0x46, 0x38], label: 'GIF image' },
  { sig: [0x25, 0x50, 0x44, 0x46], label: 'PDF document' },
  { sig: [0x50, 0x4b, 0x03, 0x04], label: 'ZIP archive' },
  { sig: [0x1f, 0x8b], label: 'GZIP archive' },
  { sig: [0x7f, 0x45, 0x4c, 0x46], label: 'ELF executable' },
  { sig: [0x52, 0x61, 0x72, 0x21], label: 'RAR archive' },
  { sig: [0x42, 0x4d], label: 'BMP image' },
]

export function detectFileType(bytes) {
  for (const s of SIGNATURES) {
    if (bytes.length >= s.sig.length && s.sig.every((v, i) => bytes[i] === v)) {
      return { label: s.label, hex: s.sig.map((b) => b.toString(16).padStart(2, '0')).join(' ') }
    }
  }
  return { label: 'Unknown', hex: '' }
}

// Classic 16-byte-per-row hex dump: offset, hex columns, ascii gutter.
export function hexDump(bytes, maxBytes = 4096) {
  const lines = []
  const len = Math.min(bytes.length, maxBytes)
  for (let off = 0; off < len; off += 16) {
    const row = bytes.subarray(off, Math.min(off + 16, len))
    const hex = Array.from(row, (b) => b.toString(16).padStart(2, '0')).join(' ').padEnd(47, ' ')
    let ascii = ''
    for (const b of row) ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : '.'
    lines.push(`${off.toString(16).padStart(8, '0')}  ${hex}  ${ascii}`)
  }
  return lines
}

// Runs of printable ASCII at least `min` chars long (like Unix `strings`).
export function extractStrings(bytes, min = 4) {
  const out = []
  let cur = ''
  for (const b of bytes) {
    if (b >= 32 && b <= 126) cur += String.fromCharCode(b)
    else { if (cur.length >= min) out.push(cur); cur = '' }
  }
  if (cur.length >= min) out.push(cur)
  return out
}
