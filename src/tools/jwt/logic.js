import { base64urlToString, base64urlToBytes } from '../../lib/base64url.js'

export function decodeJwt(token) {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return { ok: false, error: 'A JWT has three dot-separated parts.' }
  let header
  let payload
  try { header = JSON.parse(base64urlToString(parts[0])) }
  catch { return { ok: false, error: 'Header is not valid base64url JSON.' } }
  try { payload = JSON.parse(base64urlToString(parts[1])) }
  catch { return { ok: false, error: 'Payload is not valid base64url JSON.' } }
  return { ok: true, header, payload, signature: parts[2], parts }
}

export function describeClaims(payload, now = Date.now()) {
  const nowSec = Math.floor(now / 1000)
  const fmt = (s) => new Date(s * 1000).toISOString()
  const claims = []
  if ('iat' in payload) claims.push({ key: 'iat', label: 'Issued at', value: fmt(payload.iat) })
  if ('nbf' in payload) claims.push({ key: 'nbf', label: 'Not before', value: fmt(payload.nbf) })
  if ('exp' in payload) claims.push({ key: 'exp', label: 'Expires', value: fmt(payload.exp) })
  let status = 'valid'
  if ('exp' in payload && nowSec >= payload.exp) status = 'expired'
  else if ('nbf' in payload && nowSec < payload.nbf) status = 'not-yet-valid'
  return { claims, status }
}

const HMAC_HASH = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }
const RSA_HASH = { RS256: 'SHA-256', RS384: 'SHA-384', RS512: 'SHA-512' }
const EC = { ES256: { hash: 'SHA-256', curve: 'P-256' }, ES384: { hash: 'SHA-384', curve: 'P-384' } }

async function importSpki(pem, algo) {
  const b64 = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const bin = atob(b64)
  const der = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return crypto.subtle.importKey('spki', der, algo, false, ['verify'])
}

// Verify a JWT signature with the Web Crypto API. `key` is the HMAC secret
// (HS*) or a PEM-encoded public key (RS*/ES*). JOSE ECDSA signatures are raw
// r||s, which is exactly what crypto.subtle.verify expects — no conversion.
export async function verifyJwt(token, key) {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return { ok: false, error: 'Malformed token.' }
  let header
  try { header = JSON.parse(base64urlToString(parts[0])) }
  catch { return { ok: false, error: 'Bad header.' } }
  const alg = header.alg
  const data = new TextEncoder().encode(parts[0] + '.' + parts[1])
  const sig = base64urlToBytes(parts[2])
  try {
    if (alg in HMAC_HASH) {
      const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key),
        { name: 'HMAC', hash: HMAC_HASH[alg] }, false, ['verify'])
      return { ok: true, valid: await crypto.subtle.verify('HMAC', k, sig, data), alg }
    }
    if (alg in RSA_HASH) {
      const k = await importSpki(key, { name: 'RSASSA-PKCS1-v1_5', hash: RSA_HASH[alg] })
      return { ok: true, valid: await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, sig, data), alg }
    }
    if (alg in EC) {
      const k = await importSpki(key, { name: 'ECDSA', namedCurve: EC[alg].curve })
      return { ok: true, valid: await crypto.subtle.verify({ name: 'ECDSA', hash: EC[alg].hash }, k, sig, data), alg }
    }
    return { ok: false, error: `Unsupported algorithm: ${alg}` }
  } catch (e) {
    return { ok: false, error: 'Verification failed: ' + e.message }
  }
}
