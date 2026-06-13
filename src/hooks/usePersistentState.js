import { useState, useEffect } from 'react'

// localStorage-backed useState. Same API as useState, persists under `key`.
export function usePersistentState(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const stored = localStorage.getItem(key)
      return stored !== null ? JSON.parse(stored) : initialValue
    } catch {
      return initialValue
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // ignore quota / private-mode errors
    }
  }, [key, value])

  return [value, setValue]
}
