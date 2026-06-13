import { CopyButton } from './CopyButton.jsx'

export function ToolLayout({ title, copyValue, children }) {
  return (
    <section className="tool">
      <div className="tool__bar">
        <h1 className="tool__title">{title}</h1>
        <CopyButton value={copyValue} />
      </div>
      {children}
    </section>
  )
}
