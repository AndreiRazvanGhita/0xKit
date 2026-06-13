import { ToolLayout } from '../../components/ToolLayout.jsx'
import { useInstallPrompt } from '../../hooks/useInstallPrompt.js'

export function About() {
  const { canInstall, installed, install } = useInstallPrompt()

  return (
    <ToolLayout title="DevBox" subtitle="Your offline developer toolbox">
      <div className="about">
        <p>
          A fast, offline, privacy-first developer toolbox that runs entirely in
          your browser. All the small utilities you keep googling, in one page,
          nothing you type ever leaves your machine.
        </p>
        <ul className="about__points">
          <li>Results update as you type, no submit buttons.</li>
          <li>Works offline, installable as a PWA.</li>
          <li>Zero tracking, zero external calls, zero cost.</li>
          <li>Press <kbd>Ctrl</kbd>+<kbd>K</kbd> to search tools.</li>
        </ul>

        <div className="about__install" style={{ marginTop: 20 }}>
          {installed ? (
            <span className="badge">Installed ✓</span>
          ) : canInstall ? (
            <button className="btn" onClick={install}>⬇ Install DevBox</button>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Install it from your browser menu (“Install app” / “Add to Home
              Screen”) to use DevBox offline.
            </p>
          )}
        </div>
      </div>
    </ToolLayout>
  )
}
