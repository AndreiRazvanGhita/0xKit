import { useEffect, useRef, useState, useCallback } from 'react'

// Generic harness around an ES-module Web Worker. `createWorker` is a function
// that returns a fresh Worker (so callers control the worker URL). Exposes:
//   run(payload)  -> Promise<result>, supersedes any in-flight run
//   progress      -> latest fraction 0..1 (or null)
//   busy          -> whether a run is in flight
// Stale responses (from superseded runs) are ignored via an incrementing id.
export function useWorker(createWorker) {
  const workerRef = useRef(null)
  const idRef = useRef(0)
  const pendingRef = useRef(null) // { id, resolve, reject }
  const [progress, setProgress] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const worker = createWorker()
    workerRef.current = worker

    worker.onmessage = (e) => {
      const msg = e.data
      const pending = pendingRef.current
      if (!pending || msg.id !== pending.id) return // stale
      if (msg.type === 'progress') {
        setProgress(msg.fraction)
      } else if (msg.type === 'done') {
        setBusy(false); setProgress(null)
        pendingRef.current = null
        pending.resolve(msg.result)
      } else if (msg.type === 'error') {
        setBusy(false); setProgress(null)
        pendingRef.current = null
        pending.reject(new Error(msg.message))
      }
    }

    return () => {
      worker.terminate()
      workerRef.current = null
      pendingRef.current = null
    }
    // createWorker is expected to be stable (module-scope function)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const run = useCallback((payload) => {
    const worker = workerRef.current
    if (!worker) return Promise.reject(new Error('worker not ready'))
    // Settle any previous in-flight run as superseded so its promise never hangs.
    if (pendingRef.current) {
      const prev = pendingRef.current
      pendingRef.current = null
      const superseded = new Error('superseded')
      superseded.superseded = true
      prev.reject(superseded)
    }
    const id = ++idRef.current
    setBusy(true); setProgress(null)
    return new Promise((resolve, reject) => {
      pendingRef.current = { id, resolve, reject }
      worker.postMessage({ id, payload })
    })
  }, [])

  return { run, progress, busy }
}
