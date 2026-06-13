// Hash UTF-8 text with the Web Crypto API. Returns a lowercase hex digest.
export const ALGORITHMS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']

export async function hashText(algorithm, text) {
  if (!text) return ''
  const bytes = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest(algorithm, bytes)
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
