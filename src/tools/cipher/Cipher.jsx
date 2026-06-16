import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { caesarTable, frequency, vigenereDecrypt, guessKeyLength } from './logic.js'

export function Cipher() {
  const [text, setText] = usePersistentState('devbox:cipher:text', 'Wklv lv d Fdhvdu flskhu')
  const [vkey, setVkey] = usePersistentState('devbox:cipher:vkey', '')

  const caesar = useMemo(() => caesarTable(text), [text])
  const freq = useMemo(() => frequency(text), [text])
  const vig = useMemo(() => (vkey.trim() ? vigenereDecrypt(text, vkey) : ''), [text, vkey])
  const keyLens = useMemo(() => guessKeyLength(text, 12).slice(0, 3), [text])

  return (
    <ToolLayout title="Cipher Solver" subtitle="Caesar brute-force, frequency, and Vigenère" copyValue={vig || caesar.map((r) => `${r.n}: ${r.text}`).join('\n')}>
      <textarea className="field" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} />

      <h3 className="about__heading">Caesar / ROT brute-force</h3>
      <pre className="output">{caesar.map((r) => `ROT${String(r.n).padStart(2, '0')}  ${r.text}`).join('\n')}</pre>

      <h3 className="about__heading">Vigenère</h3>
      <input className="field" placeholder="key (leave blank to skip)…" value={vkey}
        onChange={(e) => setVkey(e.target.value)} spellCheck={false} />
      <p className="muted">Likely key lengths (by index of coincidence): {keyLens.map((k) => `${k.len} (${k.ic.toFixed(3)})`).join(', ')}</p>
      {vig && <pre className="output">{vig}</pre>}

      <h3 className="about__heading">Letter frequency</h3>
      <pre className="output">{freq.map((f) => `${f.letter}: ${f.count}`).join('\n') || '—'}</pre>
    </ToolLayout>
  )
}
