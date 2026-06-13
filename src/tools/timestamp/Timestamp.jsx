import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { convertTimestamp, nowTimestamp } from './logic.js'

export function Timestamp() {
  const [input, setInput] = usePersistentState('devbox:timestamp', '')
  const result = useMemo(() => convertTimestamp(input), [input])

  return (
    <ToolLayout title="Timestamp Converter" copyValue={result.output}>
      <div className="tool__bar">
        <span className="muted">Unix timestamp ↔ human date. Direction auto-detected.</span>
        <button className="btn" onClick={() => setInput(nowTimestamp())}>Now</button>
      </div>
      <input
        className="field"
        placeholder="e.g. 1700000000  or  2026-06-13T12:00:00Z"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      <div className="row" style={{ margin: '8px 0' }}>
        {result.mode === 'to-date' && <span className="badge">detected: {result.unit}</span>}
        {result.mode === 'to-unix' && <span className="badge">detected: date string</span>}
      </div>
      <pre className={'output' + (result.mode === 'error' ? ' output--error' : '')}>
        {result.output}
      </pre>
    </ToolLayout>
  )
}
