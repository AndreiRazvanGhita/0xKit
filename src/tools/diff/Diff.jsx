import { useEffect, useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { useWorker } from '../../hooks/useWorker.js'

const createWorker = () =>
  new Worker(new URL('../../workers/diff.worker.js', import.meta.url), { type: 'module' })

export function Diff() {
  const [a, setA] = usePersistentState('devbox:diff:a', '')
  const [b, setB] = usePersistentState('devbox:diff:b', '')
  const [inline, setInline] = usePersistentState('devbox:diff:inline', false)
  const [result, setResult] = useState({ ops: [], added: 0, removed: 0 })
  const { run } = useWorker(useCallback(createWorker, []))

  useEffect(() => {
    let cancelled = false
    run({ a, b })
      .then((r) => { if (!cancelled) setResult(r) })
      .catch(() => { if (!cancelled) setResult({ ops: [], added: 0, removed: 0 }) })
    return () => { cancelled = true }
  }, [a, b, run])

  const copyValue = result.ops
    .map((o) => (o.type === 'add' ? '+ ' : o.type === 'del' ? '- ' : '  ') + o.text)
    .join('\n')

  return (
    <ToolLayout title="Text Diff" subtitle="Compared off the main thread in a Web Worker" copyValue={copyValue}>
      <div className="row" style={{ marginBottom: 8 }}>
        <span className="badge" style={{ color: 'var(--ok)' }}>+{result.added}</span>
        <span className="badge" style={{ color: 'var(--error)' }}>-{result.removed}</span>
        <label className="row" style={{ gap: 4, marginLeft: 'auto' }}>
          <input type="checkbox" checked={inline} onChange={(e) => setInline(e.target.checked)} />
          inline view
        </label>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: inline ? '1fr' : '1fr 1fr', gap: 10 }}>
        <textarea className="field" placeholder="Original…" value={a} onChange={(e) => setA(e.target.value)} spellCheck={false} />
        <textarea className="field" placeholder="Changed…" value={b} onChange={(e) => setB(e.target.value)} spellCheck={false} />
      </div>
      <pre className="output" style={{ marginTop: 12 }}>
        {result.ops.map((op, i) => (
          <div key={i} style={{
            background: op.type === 'add' ? 'rgba(63,185,80,0.15)' : op.type === 'del' ? 'rgba(248,81,73,0.15)' : 'transparent',
            color: op.type === 'add' ? 'var(--ok)' : op.type === 'del' ? 'var(--error)' : 'var(--fg)',
          }}>
            {op.type === 'add' ? '+ ' : op.type === 'del' ? '- ' : '  '}{op.text || ' '}
          </div>
        ))}
      </pre>
    </ToolLayout>
  )
}
