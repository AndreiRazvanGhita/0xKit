import { useState, useCallback } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { useWorker } from '../../hooks/useWorker.js'
import { formatBytes } from './logic.js'

const createWorker = () =>
  new Worker(new URL('../../workers/filehash.worker.js', import.meta.url), { type: 'module' })

export function FileHash() {
  const { run, progress, busy } = useWorker(useCallback(createWorker, []))
  const [file, setFile] = useState(null)
  const [hex, setHex] = useState('')
  const [error, setError] = useState('')

  const hashFile = (f) => {
    if (!f) return
    setFile(f); setHex(''); setError('')
    run({ file: f })
      .then((r) => setHex(r.hex))
      .catch((e) => setError(e.message))
  }

  const onDrop = (e) => {
    e.preventDefault()
    if (e.dataTransfer.files[0]) hashFile(e.dataTransfer.files[0])
  }

  return (
    <ToolLayout title="File Hash" subtitle="SHA-256, streamed in chunks through a Web Worker" copyValue={hex}>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={onDrop}
        style={{
          border: '2px dashed var(--border)', borderRadius: 12, padding: 28,
          textAlign: 'center', color: 'var(--fg-muted)', cursor: 'pointer',
        }}
        onClick={() => document.getElementById('filehash-input').click()}
      >
        Drag a file here, or click to choose one.
        <input
          id="filehash-input" type="file" style={{ display: 'none' }}
          onChange={(e) => hashFile(e.target.files[0])}
        />
      </div>

      {file && (
        <p className="muted" style={{ marginTop: 12 }}>
          {file.name} · {formatBytes(file.size)}
        </p>
      )}

      {busy && (
        <div style={{ marginTop: 8 }}>
          <div style={{ height: 8, background: 'var(--bg-elevated)', borderRadius: 999, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${Math.round((progress || 0) * 100)}%`, background: 'var(--accent)' }} />
          </div>
          <span className="muted">{Math.round((progress || 0) * 100)}%</span>
        </div>
      )}

      {error ? (
        <pre className="output output--error">{error}</pre>
      ) : (
        <pre className="output">{hex || <span className="muted">SHA-256 appears here.</span>}</pre>
      )}
    </ToolLayout>
  )
}
