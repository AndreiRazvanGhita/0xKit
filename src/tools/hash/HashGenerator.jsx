import { useEffect, useState } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { ALGORITHMS, hashText } from './logic.js'

export function HashGenerator() {
  const [input, setInput] = usePersistentState('devbox:hash:input', '')
  const [algorithm, setAlgorithm] = usePersistentState('devbox:hash:algo', 'SHA-256')
  const [digest, setDigest] = useState('')

  useEffect(() => {
    let cancelled = false
    hashText(algorithm, input)
      .then((d) => { if (!cancelled) setDigest(d) })
      .catch(() => { if (!cancelled) setDigest('') })
    return () => { cancelled = true }
  }, [algorithm, input])

  return (
    <ToolLayout title="Hash Generator" copyValue={digest}>
      <div className="tool__bar">
        <span className="muted">Hashed live via the native Web Crypto API.</span>
        <select className="field" style={{ maxWidth: 160 }}
          value={algorithm} onChange={(e) => setAlgorithm(e.target.value)}>
          {ALGORITHMS.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <textarea
        className="field"
        placeholder="Text to hash…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      <pre className="output">{digest || <span className="muted">Digest appears here.</span>}</pre>
    </ToolLayout>
  )
}
