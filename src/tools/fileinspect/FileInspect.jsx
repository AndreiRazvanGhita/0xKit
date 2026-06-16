import { useState } from 'react'
import { ToolLayout } from '../../components/ToolLayout.jsx'
import { detectFileType, hexDump, extractStrings } from './logic.js'
import { formatBytes } from '../filehash/logic.js'

const SCAN_LIMIT = 256 * 1024 // inspect the first 256 KiB to stay responsive

export function FileInspect() {
  const [info, setInfo] = useState(null)

  const inspect = async (file) => {
    if (!file) return
    try {
      const slice = file.slice(0, SCAN_LIMIT)
      const bytes = new Uint8Array(await slice.arrayBuffer())
      setInfo({
        name: file.name,
        size: file.size,
        truncated: file.size > SCAN_LIMIT,
        type: detectFileType(bytes),
        hex: hexDump(bytes, 4096).join('\n'),
        strings: extractStrings(bytes, 4).slice(0, 200).join('\n'),
        error: null,
      })
    } catch (e) {
      setInfo({ name: file.name, error: `Could not read file: ${e.message}` })
    }
  }

  const onDrop = (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) inspect(e.dataTransfer.files[0]) }

  return (
    <ToolLayout title="File Inspector" subtitle="Magic-byte type, hex dump, and strings — all offline" copyValue={info?.strings || ''}>
      <div
        onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
        style={{ border: '2px dashed var(--border)', borderRadius: 12, padding: 28, textAlign: 'center', color: 'var(--fg-muted)', cursor: 'pointer' }}
        onClick={() => document.getElementById('fileinspect-input').click()}
      >
        Drag a file here, or click to choose one.
        <input id="fileinspect-input" type="file" style={{ display: 'none' }} onChange={(e) => inspect(e.target.files[0])} />
      </div>

      {info?.error && <pre className="output output--error" style={{ marginTop: 12 }}>{info.error}</pre>}

      {info && !info.error && (
        <>
          <p className="muted" style={{ marginTop: 12 }}>
            {info.name} · {formatBytes(info.size)} · <span className="badge">{info.type.label}</span>
            {info.truncated && ` · inspecting first ${formatBytes(SCAN_LIMIT)}`}
          </p>
          <h3 className="about__heading">Hex dump</h3>
          <pre className="output" style={{ maxHeight: 280, overflow: 'auto' }}>{info.hex}</pre>
          <h3 className="about__heading">Strings (≥4)</h3>
          <pre className="output" style={{ maxHeight: 280, overflow: 'auto' }}>{info.strings || '—'}</pre>
        </>
      )}
    </ToolLayout>
  )
}
