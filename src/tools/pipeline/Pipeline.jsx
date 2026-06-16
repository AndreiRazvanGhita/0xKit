import { useEffect, useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { useWorker } from '../../hooks/useWorker.js'
import { operations } from '../../lib/operations/index.js'

const createWorker = () =>
  new Worker(new URL('../../workers/pipeline.worker.js', import.meta.url), { type: 'module' })

const CATEGORIES = ['Encoding', 'Crypto', 'Compression', 'Hashing', 'Utility']
const opById = Object.fromEntries(operations.map((o) => [o.id, o]))

export function Pipeline() {
  const { run, busy } = useWorker(useCallback(createWorker, []))
  const [input, setInput] = usePersistentState('devbox:pipeline:input', 'SGVsbG8gMHhLaXQ=')
  const [recipe, setRecipe] = usePersistentState('devbox:pipeline:recipe', [])
  const [result, setResult] = useState(null)
  const [view, setView] = useState('text')
  const [guesses, setGuesses] = useState(null)
  const [detecting, setDetecting] = useState(false)

  const runMagic = () => {
    setDetecting(true)
    run({ kind: 'magic', input })
      .then((r) => setGuesses(r.guesses))
      .catch((e) => { if (!e.superseded) setGuesses([]) })
      .finally(() => setDetecting(false))
  }
  const applyGuess = (steps) => {
    setRecipe(steps.map((opId) => {
      const op = opById[opId]
      const params = {}
      for (const p of op.params) params[p.name] = p.default
      return { opId, params }
    }))
    setGuesses(null)
  }

  useEffect(() => {
    let cancelled = false
    run({ kind: 'run', input, steps: recipe })
      .then((r) => { if (!cancelled) setResult(r) })
      .catch((e) => { if (!cancelled && !e.superseded) setResult({ ok: false, error: e.message, outputText: '', outputHex: '' }) })
    return () => { cancelled = true }
  }, [input, recipe, run])

  const addOp = (opId) => {
    const op = opById[opId]
    const params = {}
    for (const p of op.params) params[p.name] = p.default
    setRecipe([...recipe, { opId, params }])
  }
  const removeOp = (i) => setRecipe(recipe.filter((_, idx) => idx !== i))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= recipe.length) return
    const next = recipe.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    setRecipe(next)
  }
  const setParam = (i, name, value) => {
    const next = recipe.slice()
    next[i] = { ...next[i], params: { ...next[i].params, [name]: value } }
    setRecipe(next)
  }

  const output = result ? (view === 'hex' ? result.outputHex : result.outputText) : ''
  const copyValue = result?.outputText || ''

  return (
    <ToolLayout title="Pipeline" subtitle="Chain operations to decode anything — each step feeds the next." copyValue={copyValue}>
      <textarea className="field" placeholder="Paste a blob to decode…" value={input}
        onChange={(e) => setInput(e.target.value)} spellCheck={false} />

      <div className="row" style={{ margin: '12px 0' }}>
        <select className="field" style={{ width: 'auto' }} value=""
          onChange={(e) => { if (e.target.value) addOp(e.target.value) }}>
          <option value="">+ Add operation…</option>
          {CATEGORIES.map((cat) => (
            <optgroup key={cat} label={cat}>
              {operations.filter((o) => o.category === cat).map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <button className="btn" onClick={runMagic} disabled={detecting}>Magic</button>
        {busy && <span className="muted">running…</span>}
      </div>

      {guesses && (
        <div className="magic">
          {guesses.length === 0 ? (
            <p className="muted">No confident decode found.</p>
          ) : (
            <ul className="magic__list">
              {guesses.map((g, i) => (
                <li key={i}>
                  <button className="btn magic__guess" onClick={() => applyGuess(g.steps)}>
                    <strong>{g.steps.join(' → ')}</strong>
                    <span className="muted"> · {g.reasons.join(', ') || 'decoded'}</span>
                    <div className="magic__preview">{g.preview}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ol className="recipe">
        {recipe.map((step, i) => {
          const op = opById[step.opId]
          const stepInfo = result?.perStep?.[i]
          return (
            <li key={i} className={'recipe__step' + (stepInfo && !stepInfo.ok ? ' recipe__step--error' : '')}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{i + 1}. {op ? op.name : step.opId}</strong>
                <span className="row">
                  <button className="btn" onClick={() => move(i, -1)} title="Move up">↑</button>
                  <button className="btn" onClick={() => move(i, 1)} title="Move down">↓</button>
                  <button className="btn" onClick={() => removeOp(i)} title="Remove">✕</button>
                </span>
              </div>
              {op && op.params.length > 0 && (
                <div className="row" style={{ marginTop: 8 }}>
                  {op.params.map((p) => (
                    <label key={p.name} className="row" style={{ gap: 4 }}>
                      <span className="muted">{p.name}</span>
                      {p.type === 'select' ? (
                        <select className="field" style={{ width: 'auto' }} value={step.params[p.name]}
                          onChange={(e) => setParam(i, p.name, e.target.value)}>
                          {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ) : (
                        <input className="field" style={{ width: 120 }} type={p.type === 'number' ? 'number' : 'text'}
                          value={step.params[p.name]}
                          onChange={(e) => setParam(i, p.name, p.type === 'number' ? Number(e.target.value) : e.target.value)} />
                      )}
                    </label>
                  ))}
                </div>
              )}
              {stepInfo && !stepInfo.ok && <p className="output output--error" style={{ marginTop: 6 }}>{stepInfo.error}</p>}
            </li>
          )
        })}
        {recipe.length === 0 && <li className="muted">No operations yet. Add one above.</li>}
      </ol>

      <div className="row" style={{ margin: '12px 0 6px', justifyContent: 'space-between' }}>
        <span className="muted">Output{result && result.printable != null ? ` · ${Math.round(result.printable * 100)}% printable` : ''}</span>
        <span className="row">
          <button className={'btn' + (view === 'text' ? ' btn--active' : '')} onClick={() => setView('text')}>Text</button>
          <button className={'btn' + (view === 'hex' ? ' btn--active' : '')} onClick={() => setView('hex')}>Hex</button>
        </span>
      </div>
      {result && !result.ok && result.error
        ? <pre className="output output--error">{result.error}</pre>
        : <pre className="output">{output || <span className="muted">Result appears here.</span>}</pre>}
    </ToolLayout>
  )
}
