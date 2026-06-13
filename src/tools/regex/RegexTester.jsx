import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { runRegex } from './logic.js'

const FLAGS = ['g', 'i', 'm']

export function RegexTester() {
  const [pattern, setPattern] = usePersistentState('devbox:regex:pattern', '')
  const [flags, setFlags] = usePersistentState('devbox:regex:flags', 'g')
  const [text, setText] = usePersistentState('devbox:regex:text', '')

  const result = useMemo(() => runRegex(pattern, flags, text), [pattern, flags, text])

  const toggleFlag = (f) =>
    setFlags((cur) => (cur.includes(f) ? cur.replace(f, '') : cur + f))

  return (
    <ToolLayout title="Regex Tester" copyValue={pattern}>
      <input
        className="field"
        placeholder="Pattern, e.g. \\d+"
        value={pattern}
        onChange={(e) => setPattern(e.target.value)}
        spellCheck={false}
      />
      <div className="row" style={{ margin: '10px 0' }}>
        {FLAGS.map((f) => (
          <label key={f} className="row" style={{ gap: 4 }}>
            <input type="checkbox" checked={flags.includes(f)} onChange={() => toggleFlag(f)} />
            <code>{f}</code>
          </label>
        ))}
        {result.ok ? (
          <span className="badge">{result.count} match{result.count === 1 ? '' : 'es'}</span>
        ) : (
          <span className="badge" style={{ color: 'var(--error)' }}>invalid pattern</span>
        )}
      </div>
      <textarea
        className="field"
        placeholder="Test string…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        spellCheck={false}
      />
      {result.ok ? (
        <pre className="output">
          {result.segments.map((seg, i) =>
            seg.match ? (
              <mark key={i} style={{ background: 'var(--accent)', color: 'var(--accent-fg)' }}>
                {seg.text}
              </mark>
            ) : (
              <span key={i}>{seg.text}</span>
            ),
          )}
        </pre>
      ) : (
        <pre className="output output--error">{result.error}</pre>
      )}
    </ToolLayout>
  )
}
