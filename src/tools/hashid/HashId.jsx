import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { identifyHash } from './logic.js'

export function HashId() {
  const [input, setInput] = usePersistentState('devbox:hashid', '')
  const matches = useMemo(() => identifyHash(input), [input])

  return (
    <ToolLayout title="Hash Identifier" subtitle="Guess the algorithm from a digest's shape"
      copyValue={matches.map((m) => m.name).join(', ')}>
      <input className="field" placeholder="paste a hash…" value={input}
        onChange={(e) => setInput(e.target.value)} spellCheck={false} />
      {input.trim() && (
        matches.length ? (
          <div className="row" style={{ marginTop: 12 }}>
            {matches.map((m) => <span key={m.name} className="badge">{m.name} · {m.bits}-bit</span>)}
          </div>
        ) : (
          <p className="muted" style={{ marginTop: 12 }}>No known hash matches this length/charset.</p>
        )
      )}
    </ToolLayout>
  )
}
