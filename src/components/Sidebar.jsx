import { useEffect, useMemo, useRef, useState } from 'react'
import { navigateTo } from '../hooks/useHashRoute.js'
import { Icon } from './icons.jsx'

// Preserve first-seen category order from the tools array.
function groupByCategory(tools) {
  const groups = []
  const index = new Map()
  for (const tool of tools) {
    const cat = tool.category || 'Tools'
    if (!index.has(cat)) { index.set(cat, groups.length); groups.push({ category: cat, items: [] }) }
    groups[index.get(cat)].items.push(tool)
  }
  return groups
}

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

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q ? tools.filter((t) => t.name.toLowerCase().includes(q)) : tools
    return groupByCategory(filtered)
  }, [tools, query])

  const empty = groups.length === 0

  return (
    <nav className="app__sidebar">
      <input
        ref={searchRef}
        className="sidebar__search"
        placeholder="Search tools…  (Ctrl+K)"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {empty ? (
        <p className="sidebar__empty">No tools match “{query}”.</p>
      ) : (
        groups.map((group) => (
          <div key={group.category}>
            <p className="sidebar__group">{group.category}</p>
            <ul className="sidebar__list">
              {group.items.map((tool) => (
                <li key={tool.id}>
                  <button
                    className={'sidebar__item' + (tool.id === activeId ? ' sidebar__item--active' : '')}
                    onClick={() => navigateTo(tool.id)}
                  >
                    <span className="sidebar__icon"><Icon name={tool.icon} /></span>
                    {tool.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </nav>
  )
}
