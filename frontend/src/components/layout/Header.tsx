import {
  Bell,
  Check,
  ChevronsUpDown,
  Command,
  LogOut,
  Map as MapIcon,
  Moon,
  Search,
  Sun,
  User,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjects } from '@/context/ProjectContext'
import { listDatasets } from '@/services/projects'
import { listNotifications, markNotificationsRead } from '@/services/assistant'
import type { Dataset, NotificationItem } from '@/types'
import { formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Logo } from './Sidebar'

interface HeaderProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onOpenMobileNav: () => void
}

const pages = [
  { label: 'Dashboard', to: '/' },
  { label: 'My Projects', to: '/projects' },
  { label: 'Data Explorer', to: '/data' },
  { label: 'AI GIS Assistant', to: '/assistant' },
  { label: 'Map Workspace', to: '/map' },
  { label: 'Satellite Analysis', to: '/satellite' },
  { label: 'Reports', to: '/reports' },
  { label: 'Settings', to: '/settings' },
]

export function Header({ theme, onToggleTheme, onOpenMobileNav }: HeaderProps) {
  const navigate = useNavigate()
  const { projects, activeProject, selectProject, loading } = useProjects()

  const [projectOpen, setProjectOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [notifications, setNotifications] = useState<NotificationItem[]>([])

  const projectRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    listNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]))
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
      if (e.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (projectRef.current && !projectRef.current.contains(e.target as Node)) {
        setProjectOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const unread = notifications.filter((n) => !n.read).length

  const openNotifications = async () => {
    setNotifOpen((v) => !v)
    if (!notifOpen && unread > 0) {
      try {
        await markNotificationsRead()
        setNotifications((list) => list.map((n) => ({ ...n, read: true })))
      } catch {
        /* keep stale list on failure */
      }
    }
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-surface/95 px-3 backdrop-blur-sm sm:px-5">
      <button
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
        className="cursor-pointer rounded-md p-1.5 text-text-secondary hover:bg-surface-3 lg:hidden"
      >
        <Logo compact />
      </button>

      <div className="relative shrink-0" ref={projectRef}>
        <button
          onClick={() => setProjectOpen((v) => !v)}
          className="flex h-9 max-w-[220px] cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-[13px] font-medium text-text transition-colors hover:border-border-strong"
        >
          <MapIcon size={14} className="shrink-0 text-[var(--accent)]" />
          <span className="truncate">
            {loading ? 'Loading…' : (activeProject?.name ?? 'No project')}
          </span>
          <ChevronsUpDown size={13} className="shrink-0 text-text-subtle" />
        </button>
        {projectOpen && (
          <div className="absolute left-0 top-11 z-50 w-72 rounded-lg border border-border bg-surface p-1.5 shadow-[var(--shadow-overlay)]">
            <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
              Switch project
            </p>
            {projects.map((project) => (
              <button
                key={project.id}
                onClick={() => {
                  selectProject(project.id)
                  setProjectOpen(false)
                }}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors',
                  project.id === activeProject?.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-text-secondary hover:bg-surface-3 hover:text-text',
                )}
              >
                <span className="truncate">{project.name}</span>
                {project.id === activeProject?.id && <Check size={13} />}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={() => setSearchOpen(true)}
        className="hidden h-9 flex-1 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-left text-[13px] text-text-subtle transition-colors hover:border-border-strong md:flex md:max-w-md"
      >
        <Search size={14} />
        <span className="flex-1">Search projects, datasets, pages…</span>
        <kbd className="mono-num hidden items-center gap-0.5 rounded border border-border bg-surface px-1.5 py-0.5 text-[10.5px] text-text-subtle sm:inline-flex">
          <Command size={10} /> K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          className="cursor-pointer rounded-md p-2 text-text-secondary hover:bg-surface-3 hover:text-text md:hidden"
        >
          <Search size={16} />
        </button>

        <button
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="cursor-pointer rounded-md p-2 text-text-secondary transition-colors hover:bg-surface-3 hover:text-text"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="relative" ref={notifRef}>
          <button
            onClick={openNotifications}
            aria-label="Notifications"
            className="relative cursor-pointer rounded-md p-2 text-text-secondary transition-colors hover:bg-surface-3 hover:text-text"
          >
            <Bell size={16} />
            {unread > 0 && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[var(--danger)] ring-2 ring-[var(--surface)]" />
            )}
          </button>
          {notifOpen && (
            <div className="absolute right-0 top-11 z-50 w-[340px] rounded-lg border border-border bg-surface shadow-[var(--shadow-overlay)]">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <span className="text-[13px] font-semibold">Notifications</span>
                <Badge tone="neutral">{unread} new</Badge>
              </div>
              <ul className="max-h-80 overflow-y-auto">
                {notifications.length === 0 && (
                  <li className="px-4 py-6 text-center text-[12.5px] text-text-subtle">
                    No notifications yet.
                  </li>
                )}
                {notifications.map((n) => (
                  <li
                    key={n.id}
                    className="border-b border-border px-4 py-3 last:border-0 hover:bg-surface-2"
                  >
                    <div className="flex items-start gap-2">
                      <span
                        className={cn(
                          'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full',
                          n.tone === 'danger'
                            ? 'bg-[var(--danger)]'
                            : n.tone === 'success'
                              ? 'bg-[var(--success)]'
                              : n.tone === 'warning'
                                ? 'bg-[var(--warning)]'
                                : 'bg-[var(--accent)]',
                        )}
                      />
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-text">{n.title}</p>
                        <p className="mt-0.5 text-[12px] leading-snug text-text-secondary">
                          {n.detail}
                        </p>
                        <p className="mt-1 text-[11px] text-text-subtle">
                          {formatRelative(n.createdAt)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="relative ml-1" ref={profileRef}>
          <button
            onClick={() => setProfileOpen((v) => !v)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-[var(--accent-soft)] text-[12px] font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent-border)]"
            aria-label="Account menu"
          >
            AR
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-border bg-surface p-1.5 shadow-[var(--shadow-overlay)]">
              <div className="border-b border-border px-2.5 py-2.5">
                <p className="text-[13px] font-medium text-text">Arun Raghavan</p>
                <p className="text-[11.5px] text-text-subtle">arun@gioverse.io</p>
              </div>
              <button
                onClick={() => {
                  navigate('/settings')
                  setProfileOpen(false)
                }}
                className="mt-1.5 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text-secondary hover:bg-surface-3 hover:text-text"
              >
                <User size={14} /> Account settings
              </button>
              <button
                onClick={() => setProfileOpen(false)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text-secondary hover:bg-surface-3 hover:text-text"
              >
                <LogOut size={14} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      {searchOpen && (
        <SearchPalette
          query={query}
          setQuery={setQuery}
          onClose={() => setSearchOpen(false)}
        />
      )}
    </header>
  )
}

function SearchPalette({
  query,
  setQuery,
  onClose,
}: {
  query: string
  setQuery: (q: string) => void
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { projects } = useProjects()
  const [datasets, setDatasets] = useState<Dataset[]>([])

  useEffect(() => {
    listDatasets()
      .then(setDatasets)
      .catch(() => setDatasets([]))
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (text: string) => !q || text.toLowerCase().includes(q)

    const pageResults = pages
      .filter((p) => match(p.label))
      .slice(0, 4)
      .map((p) => ({ id: `page:${p.to}`, label: p.label, group: 'Pages', to: p.to }))

    const projectResults = projects
      .filter((p) => match(p.name))
      .slice(0, 4)
      .map((p) => ({ id: `project:${p.id}`, label: p.name, group: 'Projects', to: `/projects/${p.id}` }))

    const datasetResults = datasets
      .filter((d) => match(d.name))
      .slice(0, 5)
      .map((d) => ({ id: `dataset:${d.id}`, label: d.name, group: 'Datasets', to: '/data' }))

    return [...pageResults, ...projectResults, ...datasetResults]
  }, [query, projects, datasets])

  const go = (to: string) => {
    onClose()
    navigate(to)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden />
      <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-overlay)]">
        <div className="flex items-center gap-2.5 border-b border-border px-4">
          <Search size={15} className="text-text-subtle" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'Enter' && results[0]) go(results[0].to)
            }}
            placeholder="Search projects, datasets and pages…"
            className="h-12 flex-1 bg-transparent text-[13.5px] text-text outline-none placeholder:text-text-subtle"
          />
          <kbd className="mono-num rounded border border-border px-1.5 py-0.5 text-[10.5px] text-text-subtle">
            ESC
          </kbd>
        </div>
        <ul className="max-h-72 overflow-y-auto p-1.5">
          {results.length === 0 && (
            <li className="px-3 py-8 text-center text-[12.5px] text-text-subtle">
              No results for “{query}”
            </li>
          )}
          {results.map((result) => (
            <li key={result.id}>
              <button
                onClick={() => go(result.to)}
                className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-2"
              >
                <span className="flex-1 truncate text-[13px] text-text">{result.label}</span>
                <span className="text-[11px] uppercase tracking-wide text-text-subtle">
                  {result.group}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 border-t border-border bg-surface-2 px-4 py-2 text-[11px] text-text-subtle">
          <span>
            <Button variant="ghost" size="sm" className="pointer-events-none h-5 px-1 text-[11px]">
              Enter
            </Button>{' '}
            to open
          </span>
        </div>
      </div>
    </div>
  )
}
