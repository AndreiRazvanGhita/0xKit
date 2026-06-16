import { ToolLayout } from '../../components/ToolLayout.jsx'
import { useInstallPrompt } from '../../hooks/useInstallPrompt.js'

export function About() {
  const { canInstall, installed, install } = useInstallPrompt()

  return (
    <ToolLayout title="0xKit" subtitle="Your offline CTF field kit">
      <div className="about">
        <p>
          A fast, offline, zero-trust toolkit for CTF recon, cryptography, and
          forensics. Paste challenge data and decode it entirely in your browser —
          nothing you touch ever leaves your machine.
        </p>
        <ul className="about__points">
          <li>Chain operations in the <strong>Pipeline</strong>, or hit <strong>Magic</strong> to auto-detect an encoding.</li>
          <li>Classical crypto, XOR brute-force, hashing, and file forensics built in.</li>
          <li>Works offline, installable as a PWA. Zero tracking, zero external calls.</li>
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
