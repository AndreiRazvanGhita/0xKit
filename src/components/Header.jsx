export function Header({ theme, onToggleTheme }) {
  return (
    <header className="header">
      <span className="header__brand">⚙️ DevBox</span>
      <button className="btn" onClick={onToggleTheme} aria-label="Toggle theme">
        {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
      </button>
    </header>
  )
}
