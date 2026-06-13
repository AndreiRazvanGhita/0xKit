import { useState } from 'react'

export function CopyButton({ value }) {
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // clipboard unavailable; no-op
    }
  }

  return (
    <button className="btn" onClick={onCopy} disabled={!value}>
      {copied ? 'Copied!' : 'Copy'}
    </button>
  )
}
