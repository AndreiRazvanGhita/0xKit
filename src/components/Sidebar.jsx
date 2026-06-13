import { useEffect, useMemo, useRef, useState } from 'react'
import { navigateTo } from '../hooks/useHashRoute.js'

export function Sidebar({ tools, activeId }) {
  const [query, setQuery] = useState('')
  const searchRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
        searchRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return tools
    return tools.filter((t) => t.name.toLowerCase().includes(q))
  }, [tools, query])

  return (
    <nav className="app__sidebar">
      <input
        ref={searchRef}
        className="sidebar__search"
        placeholder="Search tools…  (Ctrl+K)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {filtered.length === 0 ? (
        <p className="sidebar__empty">No tools match “{query}”.</p>
      ) : (
        <ul className="sidebar__list">
          {filtered.map((tool) => (
            <li key={tool.id}>
              <button
                className={
                  'sidebar__item' + (tool.id === activeId ? ' sidebar__item--active' : '')
                }
                onClick={() => navigateTo(tool.id)}
              >
                <span className="sidebar__icon">{tool.icon}</span>
                {tool.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
