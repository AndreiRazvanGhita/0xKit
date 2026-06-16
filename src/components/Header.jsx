import { Icon } from './icons.jsx'

export function Header({ theme, onToggleTheme }) {
  return (
    <header className="header">
      <span className="header__brand"><Icon name="terminal" size={18} /> 0xKit</span>
      <button className="btn btn--icon" onClick={onToggleTheme} aria-label="Toggle theme">
        {theme === 'dark' ? <><Icon name="sun" size={16} /> Light</> : <><Icon name="moon" size={16} /> Dark</>}
      </button>
    </header>
  )
}
