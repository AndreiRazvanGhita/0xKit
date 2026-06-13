import { useMemo } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { parseColor } from './logic.js'

export function ColorConverter() {
  const [input, setInput] = usePersistentState('devbox:color', '#2f6feb')
  const result = useMemo(() => parseColor(input), [input])

  const copyValue = result.ok ? `${result.hex}\n${result.rgb}\n${result.hsl}` : ''

  return (
    <ToolLayout title="Color Converter" copyValue={copyValue}>
      <div className="row">
        <input
          className="field"
          style={{ maxWidth: 280 }}
          placeholder="#2f6feb, rgb(47,111,235), hsl(...)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          spellCheck={false}
        />
        <div
          aria-label="color swatch"
          style={{
            width: 44, height: 44, borderRadius: 10,
            border: '1px solid var(--border)',
            background: result.ok ? result.swatch : 'transparent',
          }}
        />
      </div>
      {result.ok ? (
        <pre className="output">{`HEX: ${result.hex}\nRGB: ${result.rgb}\nHSL: ${result.hsl}`}</pre>
      ) : (
        <pre className="output muted">
          {result.empty ? 'Enter a color to convert.' : 'Unrecognized color format.'}
        </pre>
      )}
    </ToolLayout>
  )
}
