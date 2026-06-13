// Auto-detect: if the input contains %xx escapes, decode; otherwise encode.
export function convertUrl(input) {
  if (!input.trim()) return { direction: null, output: '' }

  if (/%[0-9a-fA-F]{2}/.test(input)) {
    try {
      return { direction: 'decode', output: decodeURIComponent(input) }
    } catch {
      // malformed escapes — fall back to encode
    }
  }
  return { direction: 'encode', output: encodeURIComponent(input) }
}
