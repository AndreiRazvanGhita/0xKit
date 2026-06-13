import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { convertBase64 } from './logic.js'

export function Base64() {
  const [input, setInput] = usePersistentState('devbox:base64', '')
  const result = useMemo(() => convertBase64(input), [input])

  return (
    <ToolLayout title="Base64 Encode / Decode" copyValue={result.output}>
      <div className="tool__bar">
        <span className="muted">Direction auto-detected from your input.</span>
        {result.direction && <span className="badge">detected: {result.direction}</span>}
      </div>
      <textarea
        className="field"
        placeholder="Type text to encode, or paste Base64 to decode…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      <pre className="output">{result.output}</pre>
    </ToolLayout>
  )
}
