import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { listProjects } from '@/services/projects'
import type { Project } from '@/types'

interface ProjectContextValue {
  projects: Project[]
  loading: boolean
  error: string | null
  activeProject: Project | undefined
  activeProjectId: string | null
  selectProject: (id: string) => void
  refresh: () => void
}

const ProjectContext = createContext<ProjectContextValue | null>(null)

const STORAGE_KEY = 'gioverse.activeProject'

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEY),
  )

  const refresh = useCallback(() => {
    setLoading(true)
    listProjects()
      .then((data) => {
        setProjects(data)
        setError(null)
        setActiveProjectId((current) => {
          if (current && data.some((p) => p.id === current)) return current
          const fallback = data[0]?.id ?? null
          if (fallback) localStorage.setItem(STORAGE_KEY, fallback)
          return fallback
        })
      })
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Failed to load projects'),
      )
      .finally(() => setLoading(false))
  }, [])

  useEffect(refresh, [refresh])

  const selectProject = useCallback((id: string) => {
    setActiveProjectId(id)
    localStorage.setItem(STORAGE_KEY, id)
  }, [])

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId),
    [projects, activeProjectId],
  )

  const value = useMemo(
    () => ({
      projects,
      loading,
      error,
      activeProject,
      activeProjectId,
      selectProject,
      refresh,
    }),
    [projects, loading, error, activeProject, activeProjectId, selectProject, refresh],
  )

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

export function useProjects(): ProjectContextValue {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProjects must be used inside ProjectProvider')
  return ctx
}
