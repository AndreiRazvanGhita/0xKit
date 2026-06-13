import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { formatJson } from './logic.js'

export function JsonFormatter() {
  const [input, setInput] = usePersistentState('devbox:json', '')
  const result = useMemo(() => formatJson(input), [input])

  return (
    <ToolLayout title="JSON Formatter" copyValue={result.ok ? result.output : ''}>
      <textarea
        className="field"
        placeholder='Paste JSON here, e.g. {"hello":"world"}'
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      {result.ok ? (
        <pre className="output">{result.output}</pre>
      ) : (
        <pre className="output output--error">
          {result.line ? `Line ${result.line}: ` : ''}{result.error}
        </pre>
      )}
    </ToolLayout>
  )
}
