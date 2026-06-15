// base64url <-> bytes/string. Restores padding and the standard alphabet, then
// uses native atob.
export function base64urlToBytes(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/')
  while (s.length % 4) s += '='
  const bin = atob(s)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

export function base64urlToString(str) {
  return new TextDecoder().decode(base64urlToBytes(str))
}
