import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { hexToBytes, toBytes, bytesToText } from '../../lib/bytes.js'
import { singleByteBruteforce } from './logic.js'

function parseInput(value, format) {
  if (format === 'hex') return hexToBytes(value)
  return toBytes(value)
}

export function Xor() {
  const [value, setValue] = usePersistentState('devbox:xor:input', '')
  const [format, setFormat] = usePersistentState('devbox:xor:format', 'utf8')

  const result = useMemo(() => {
    if (!value.trim()) return { ok: true, top: [] }
    try {
      const bytes = parseInput(value, format)
      return { ok: true, top: singleByteBruteforce(bytes).slice(0, 12) }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  }, [value, format])

  return (
    <ToolLayout title="XOR Brute-Force" subtitle="Single-byte XOR key recovery, ranked by printability"
      copyValue={result.ok && result.top[0] ? result.top[0].text : ''}>
      <div className="row" style={{ marginBottom: 8 }}>
        <label className="row" style={{ gap: 4 }}>
          <span className="muted">input format</span>
          <select className="field" style={{ width: 'auto' }} value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="utf8">utf8</option>
            <option value="hex">hex</option>
          </select>
        </label>
      </div>
      <textarea className="field" placeholder={format === 'hex' ? 'paste hex bytes…' : 'paste ciphertext…'}
        value={value} onChange={(e) => setValue(e.target.value)} spellCheck={false} />
      {result.ok ? (
        <pre className="output">
          {result.top.length
            ? result.top.map((c) => `key 0x${c.key.toString(16).padStart(2, '0')} (${Math.round(c.printable * 100)}%)  ${c.text}`).join('\n')
            : 'Top candidates appear here.'}
        </pre>
      ) : (
        <pre className="output output--error">{result.error}</pre>
      )}
    </ToolLayout>
  )
}
