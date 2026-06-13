import { CopyButton } from './CopyButton.jsx'

export function ToolLayout({ title, subtitle, copyValue, children }) {
  return (
    <section className="tool">
      <div className="tool__bar">
        <div>
          <h1 className="tool__title">{title}</h1>
          {subtitle && <p className="muted" style={{ margin: 0 }}>{subtitle}</p>}
        </div>
        <CopyButton value={copyValue} />
      </div>
      {children}
    </section>
  )
}
