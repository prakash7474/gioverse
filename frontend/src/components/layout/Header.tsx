import { LogOut, Moon, Search, Settings as SettingsIcon, Sun, User } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { listProjects } from '@/services/api'
import type { Project } from '@/types'
import { Logo } from './Sidebar'

interface HeaderProps {
  theme: 'light' | 'dark'
  onToggleTheme: () => void
  onOpenMobileNav: () => void
}

const pages = [
  { label: 'Dashboard', to: '/' },
  { label: 'My Projects', to: '/projects' },
  { label: 'SRS Documents', to: '/srs' },
  { label: 'Settings', to: '/settings' },
]

function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
}

export function Header({ theme, onToggleTheme, onOpenMobileNav }: HeaderProps) {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [projects, setProjects] = useState<Project[]>([])
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (searchOpen) listProjects().then(setProjects).catch(() => setProjects([]))
  }, [searchOpen])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearchOpen(true) }
      if (e.key === 'Escape') setSearchOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (t: string) => !q || t.toLowerCase().includes(q)
    return [
      ...pages.filter((p) => match(p.label)).slice(0, 4).map((p) => ({ id: `page:${p.to}`, label: p.label, group: 'Pages', to: p.to })),
      ...projects.filter((p) => match(p.name)).slice(0, 6).map((p) => ({ id: `project:${p.id}`, label: p.name, group: 'Projects', to: `/projects/${p.id}` })),
    ]
  }, [query, projects])

  const go = (to: string) => { setSearchOpen(false); navigate(to) }

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-surface/95 px-3 backdrop-blur-sm sm:px-5">
      <button onClick={onOpenMobileNav} aria-label="Open navigation" className="cursor-pointer rounded-md p-1.5 text-text-secondary hover:bg-surface-3 lg:hidden">
        <Logo compact />
      </button>

      <button
        onClick={() => setSearchOpen(true)}
        className="hidden h-9 flex-1 cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-2 px-3 text-left text-[13px] text-text-subtle transition-colors hover:border-border-strong md:flex md:max-w-md"
      >
        <Search size={14} />
        <span className="flex-1">Search projects and pages…</span>
        <kbd className="mono-num hidden items-center gap-0.5 rounded border border-border bg-surface px-1.5 py-0.5 text-[10.5px] text-text-subtle sm:inline-flex">Ctrl K</kbd>
      </button>

      <div className="ml-auto flex items-center gap-1.5">
        <button onClick={() => setSearchOpen(true)} aria-label="Search" className="cursor-pointer rounded-md p-2 text-text-secondary hover:bg-surface-3 hover:text-text md:hidden">
          <Search size={16} />
        </button>
        <button onClick={onToggleTheme} aria-label="Toggle theme" className="cursor-pointer rounded-md p-2 text-text-secondary transition-colors hover:bg-surface-3 hover:text-text">
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="relative ml-1" ref={profileRef}>
          <button
            onClick={() => setProfileOpen((v) => !v)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-[var(--accent-soft)] text-[12px] font-semibold text-[var(--accent-text)] transition-colors hover:border-[var(--accent-border)]"
            aria-label="Account menu"
          >
            {user ? initials(user.name) : '…'}
          </button>
          {profileOpen && (
            <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-border bg-surface p-1.5 shadow-[var(--shadow-overlay)]">
              <div className="border-b border-border px-2.5 py-2.5">
                <p className="text-[13px] font-medium text-text">{user?.name}</p>
                <p className="text-[11.5px] text-text-subtle">{user?.email}</p>
              </div>
              <button onClick={() => { navigate('/settings'); setProfileOpen(false) }} className="mt-1.5 flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text-secondary hover:bg-surface-3 hover:text-text">
                <SettingsIcon size={14} /> Account settings
              </button>
              <button onClick={() => { logout(); navigate('/login') }} className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-text-secondary hover:bg-surface-3 hover:text-text">
                <LogOut size={14} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>

      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-[12vh]">
          <div className="fixed inset-0 bg-black/45" onClick={() => setSearchOpen(false)} aria-hidden />
          <div className="relative w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-overlay)]">
            <div className="flex items-center gap-2.5 border-b border-border px-4">
              <Search size={15} className="text-text-subtle" />
              <input
                autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && results[0]) go(results[0].to) }}
                placeholder="Search projects and pages…"
                className="h-12 flex-1 bg-transparent text-[13.5px] text-text outline-none placeholder:text-text-subtle"
              />
              <kbd className="mono-num rounded border border-border px-1.5 py-0.5 text-[10.5px] text-text-subtle">ESC</kbd>
            </div>
            <ul className="max-h-72 overflow-y-auto p-1.5">
              {results.length === 0 && <li className="px-3 py-8 text-center text-[12.5px] text-text-subtle">No results for “{query}”</li>}
              {results.map((r) => (
                <li key={r.id}>
                  <button onClick={() => go(r.to)} className="flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-left hover:bg-surface-2">
                    <span className="flex-1 truncate text-[13px] text-text">{r.label}</span>
                    <span className="text-[11px] uppercase tracking-wide text-text-subtle">{r.group}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-3 border-t border-border bg-surface-2 px-4 py-2 text-[11px] text-text-subtle">
              <User size={12} /> Enter to open
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
