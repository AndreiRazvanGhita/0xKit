import { useEffect, useMemo, useState } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { decodeJwt, describeClaims, verifyJwt } from './logic.js'

export function Jwt() {
  const [token, setToken] = usePersistentState('devbox:jwt:token', '')
  const [key, setKey] = usePersistentState('devbox:jwt:key', '')
  const decoded = useMemo(() => decodeJwt(token), [token])
  const claims = useMemo(
    () => (decoded.ok ? describeClaims(decoded.payload) : null),
    [decoded],
  )
  const [verify, setVerify] = useState(null)

  useEffect(() => {
    let cancelled = false
    if (!token.trim() || !key.trim()) { setVerify(null); return }
    verifyJwt(token, key).then((r) => { if (!cancelled) setVerify(r) })
    return () => { cancelled = true }
  }, [token, key])

  const copyValue = decoded.ok ? JSON.stringify(decoded.payload, null, 2) : ''

  return (
    <ToolLayout title="JWT Decoder" subtitle="Decode + verify signatures via Web Crypto" copyValue={copyValue}>
      <textarea className="field" placeholder="Paste a JWT…" value={token}
        onChange={(e) => setToken(e.target.value)} spellCheck={false} />

      {!decoded.ok ? (
        token.trim() && <pre className="output output--error">{decoded.error}</pre>
      ) : (
        <>
          <div className="row" style={{ margin: '10px 0' }}>
            <span className="badge">{decoded.header.alg}</span>
            {claims && (
              <span className="badge" style={{
                color: claims.status === 'valid' ? 'var(--ok)' : 'var(--error)',
              }}>{claims.status}</span>
            )}
          </div>
          <pre className="output">{`Header:\n${JSON.stringify(decoded.header, null, 2)}\n\nPayload:\n${JSON.stringify(decoded.payload, null, 2)}`}</pre>
          {claims && claims.claims.length > 0 && (
            <pre className="output">{claims.claims.map((c) => `${c.label}: ${c.value}`).join('\n')}</pre>
          )}
          <input className="field" placeholder="HMAC secret, or PEM public key, to verify…"
            value={key} onChange={(e) => setKey(e.target.value)} spellCheck={false} />
          {verify && (
            verify.ok ? (
              <p className="badge" style={{ color: verify.valid ? 'var(--ok)' : 'var(--error)' }}>
                signature {verify.valid ? 'valid ✓' : 'invalid ✗'}
              </p>
            ) : (
              <p className="muted">{verify.error}</p>
            )
          )}
        </>
      )}
    </ToolLayout>
  )
}
