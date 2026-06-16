import { Icon } from './icons.jsx'

export function Header({ theme, onToggleTheme }) {
  return (
    <header className="header">
      <span className="header__brand"><Icon name="terminal" size={18} /> 0xKit</span>
      <button className="btn" onClick={onToggleTheme} aria-label="Toggle theme">
        {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
      </button>
    </header>
  )
}
