import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { parseCron, describeCron, nextRuns } from './logic.js'

export function Cron() {
  const [expr, setExpr] = usePersistentState('devbox:cron', '*/15 * * * *')
  const result = useMemo(() => {
    const parsed = parseCron(expr)
    if (!parsed.ok) return parsed
    return {
      ok: true,
      description: describeCron(parsed.model),
      runs: nextRuns(parsed.model, new Date(), 5),
    }
  }, [expr])

  const copyValue = result.ok
    ? `${result.description}\n${result.runs.map((r) => r.toString()).join('\n')}`
    : ''

  return (
    <ToolLayout title="Cron Explainer" subtitle="Plain-English schedule + next run times" copyValue={copyValue}>
      <input className="field" placeholder="* * * * *  (minute hour day month weekday)"
        value={expr} onChange={(e) => setExpr(e.target.value)} spellCheck={false} />
      {result.ok ? (
        <>
          <p style={{ fontSize: 18, margin: '14px 0' }}>{result.description}</p>
          <span className="muted">Next runs:</span>
          <pre className="output">
            {result.runs.length
              ? result.runs.map((r) => `${r.toLocaleString()}  ·  ${r.toUTCString()}`).join('\n')
              : 'No upcoming runs in the search window.'}
          </pre>
        </>
      ) : (
        <pre className="output output--error">{result.error}</pre>
      )}
    </ToolLayout>
  )
}
