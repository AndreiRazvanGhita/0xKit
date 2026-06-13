// Parse a color from HEX (#rgb / #rrggbb), rgb(r,g,b), or hsl(h,s%,l%) and return
// all three representations plus a canonical hex for the swatch.
export function parseColor(input) {
  const s = input.trim().toLowerCase()
  if (!s) return { ok: false, empty: true }

  let rgb = parseHex(s) || parseRgb(s) || parseHslInput(s)
  if (!rgb) return { ok: false, empty: false }

  const { r, g, b } = rgb
  const hsl = rgbToHsl(r, g, b)
  return {
    ok: true,
    hex: rgbToHex(r, g, b),
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
    swatch: rgbToHex(r, g, b),
  }
}

function parseHex(s) {
  let m = /^#?([0-9a-f]{3})$/.exec(s)
  if (m) {
    const [r, g, b] = m[1].split('').map((c) => parseInt(c + c, 16))
    return { r, g, b }
  }
  m = /^#?([0-9a-f]{6})$/.exec(s)
  if (m) {
    return {
      r: parseInt(m[1].slice(0, 2), 16),
      g: parseInt(m[1].slice(2, 4), 16),
      b: parseInt(m[1].slice(4, 6), 16),
    }
  }
  return null
}

function parseRgb(s) {
  const m = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/.exec(s)
  if (!m) return null
  const r = clamp(+m[1]), g = clamp(+m[2]), b = clamp(+m[3])
  return { r, g, b }
}

function parseHslInput(s) {
  const m = /^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%/.exec(s)
  if (!m) return null
  return hslToRgb(+m[1] % 360, clamp(+m[2], 100), clamp(+m[3], 100))
}

function clamp(n, max = 255) { return Math.max(0, Math.min(max, n)) }

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  const d = max - min
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1))
    switch (max) {
      case r: h = ((g - b) / d) % 6; break
      case g: h = (b - r) / d + 2; break
      default: h = (r - g) / d + 4
    }
    h *= 60
    if (h < 0) h += 360
  }
  return { h: Math.round(h) % 360, s: Math.round(s * 100), l: Math.round(l * 100) }
}

function hslToRgb(h, s, l) {
  s /= 100; l /= 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r = 0, g = 0, b = 0
  if (h < 60) { r = c; g = x } else if (h < 120) { r = x; g = c }
  else if (h < 180) { g = c; b = x } else if (h < 240) { g = x; b = c }
  else if (h < 300) { r = x; b = c } else { r = c; b = x }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  }
}
