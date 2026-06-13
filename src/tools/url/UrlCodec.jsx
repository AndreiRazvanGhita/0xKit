import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { convertUrl } from './logic.js'

export function UrlCodec() {
  const [input, setInput] = usePersistentState('devbox:url', '')
  const result = useMemo(() => convertUrl(input), [input])

  return (
    <ToolLayout title="URL Encode / Decode" copyValue={result.output}>
      <div className="tool__bar">
        <span className="muted">Direction auto-detected from your input.</span>
        {result.direction && <span className="badge">detected: {result.direction}</span>}
      </div>
      <textarea
        className="field"
        placeholder="Type text to encode, or paste an encoded URL to decode…"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      <pre className="output">{result.output}</pre>
    </ToolLayout>
  )
}
