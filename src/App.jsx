import { Header } from './components/Header.jsx'
import { Sidebar } from './components/Sidebar.jsx'
import { useHashRoute } from './hooks/useHashRoute.js'
import { useTheme } from './hooks/useTheme.js'
import { tools } from './tools.config.js'

export function App() {
  const route = useHashRoute()
  const { theme, toggle } = useTheme()

  const active = tools.find((t) => t.id === route) || tools[0]
  const ActiveTool = active.component

  return (
    <div className="app">
      <div className="app__header">
        <Header theme={theme} onToggleTheme={toggle} />
      </div>
      <Sidebar tools={tools} activeId={active.id} />
      <main className="app__main">
        <ActiveTool />
      </main>
    </div>
  )
}
