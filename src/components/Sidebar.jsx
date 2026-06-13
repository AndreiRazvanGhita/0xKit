import { navigateTo } from '../hooks/useHashRoute.js'

export function Sidebar({ tools, activeId }) {
  return (
    <nav className="app__sidebar">
      <ul className="sidebar__list">
        {tools.map((tool) => (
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
    </nav>
  )
}
