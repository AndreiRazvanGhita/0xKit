import { useState, useEffect } from 'react'

// Returns the current tool id parsed from window.location.hash (e.g. "#/json" -> "json").
// Returns '' when no/unknown hash; App falls back to the first tool.
export function useHashRoute() {
  const parse = () => window.location.hash.replace(/^#\/?/, '')
  const [route, setRoute] = useState(parse)

  useEffect(() => {
    const onChange = () => setRoute(parse())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return route
}

export function navigateTo(id) {
  window.location.hash = `/${id}`
}
