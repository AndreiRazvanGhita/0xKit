import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { convertCases } from './logic.js'

const ORDER = ['camelCase', 'snake_case', 'PascalCase', 'kebab-case', 'UPPER_CASE', 'lower case', 'Title Case']

export function TextCase() {
  const [input, setInput] = usePersistentState('devbox:textcase', '')
  const cases = useMemo(() => convertCases(input), [input])

  const copyValue = ORDER.map((k) => `${k}: ${cases[k]}`).join('\n')

  return (
    <ToolLayout title="Text Case Converter" copyValue={copyValue}>
      <input
        className="field"
        placeholder="e.g. hello world example"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        spellCheck={false}
      />
      <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
        {ORDER.map((k) => (
          <div key={k} className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted" style={{ minWidth: 110 }}>{k}</span>
            <code className="output" style={{ flex: 1, margin: 0 }}>{cases[k]}</code>
          </div>
        ))}
      </div>
    </ToolLayout>
  )
}
