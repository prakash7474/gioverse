import { lazy, Suspense, type ReactNode } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { Spinner } from './components/common/Spinner'
import { useAuth } from './context/AuthContext'
import { useTheme } from './hooks/useTheme'
import { LoginPage, RegisterPage } from './pages/AuthPage'
import { DashboardPage } from './pages/DashboardPage'
import { DatabasePage } from './pages/DatabasePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { ProjectsPage } from './pages/ProjectsPage'
import { SettingsPage } from './pages/SettingsPage'
import { SrsLibraryPage } from './pages/SrsLibraryPage'

const ProjectDetailPage = lazy(() =>
  import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })),
)

const DatabaseWorkspacePage = lazy(() =>
  import('./pages/DatabaseWorkspacePage').then((m) => ({ default: m.DatabaseWorkspacePage })),
)

function PageFallback() {
  return (
    <div className="flex h-full min-h-64 items-center justify-center gap-2.5 text-[13px] text-text-subtle">
      <Spinner size={15} /> Loading workspace…
    </div>
  )
}

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg">
        <div className="flex items-center gap-2.5 text-[13px] text-text-subtle"><Spinner size={16} /> Checking your session…</div>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

export default function App() {
  const { theme, toggleTheme } = useTheme()

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        element={
          <Protected>
            <AppShell theme={theme} onToggleTheme={toggleTheme} />
          </Protected>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route
          path="/projects/:id"
          element={
            <Suspense fallback={<PageFallback />}>
              <ProjectDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/projects/:id/database"
          element={
            <Suspense fallback={<PageFallback />}>
              <DatabaseWorkspacePage />
            </Suspense>
          }
        />
        <Route path="/database" element={<DatabasePage />} />
        <Route path="/srs" element={<SrsLibraryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
