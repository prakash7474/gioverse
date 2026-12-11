import { lazy, Suspense, type ReactNode } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { Spinner } from './components/common/Spinner'
import { useTheme } from './hooks/useTheme'
import { AssistantPage } from './pages/AssistantPage'
import { DashboardPage } from './pages/DashboardPage'
import { DataExplorerPage } from './pages/DataExplorerPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'

const ProjectDetailPage = lazy(() =>
  import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })),
)
const AnalysisPage = lazy(() =>
  import('./pages/AnalysisPage').then((m) => ({ default: m.AnalysisPage })),
)
const MapWorkspacePage = lazy(() =>
  import('./pages/MapWorkspacePage').then((m) => ({ default: m.MapWorkspacePage })),
)
const SatellitePage = lazy(() =>
  import('./pages/SatellitePage').then((m) => ({ default: m.SatellitePage })),
)

function PageFallback() {
  return (
    <div className="flex h-full min-h-64 items-center justify-center gap-2.5 text-[13px] text-text-subtle">
      <Spinner size={15} /> Loading screen…
    </div>
  )
}

function Lazy({ children }: { children: ReactNode }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>
}

export default function App() {
  const { theme, toggleTheme } = useTheme()

  return (
    <Routes>
      <Route element={<AppShell theme={theme} onToggleTheme={toggleTheme} />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route
          path="/projects/:id"
          element={
            <Lazy>
              <ProjectDetailPage />
            </Lazy>
          }
        />
        <Route path="/data" element={<DataExplorerPage />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route
          path="/map"
          element={
            <Lazy>
              <MapWorkspacePage />
            </Lazy>
          }
        />
        <Route
          path="/satellite"
          element={
            <Lazy>
              <SatellitePage />
            </Lazy>
          }
        />
        <Route
          path="/analysis/:id"
          element={
            <Lazy>
              <AnalysisPage />
            </Lazy>
          }
        />
        <Route path="/reports" element={<ReportsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
