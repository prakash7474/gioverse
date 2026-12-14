import {
  BookOpen,
  Braces,
  CheckCircle2,
  Database,
  FileText,
  FolderKanban,
  History,
  Import,
  KeyRound,
  LayoutDashboard,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  ScrollText,
  Settings,
  Shapes,
  Table2,
  Workflow,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/utils/cn'

interface NavEntry {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const primaryNav: NavEntry[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/srs', label: 'SRS Documents', icon: ScrollText },
]

const phase2Nav: NavEntry[] = [
  { to: '/database', label: 'Database Design', icon: Database },
  { to: '/database?section=overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/database?section=import', label: 'Requirement Import', icon: Import },
  { to: '/database?section=entities', label: 'Domain Entities', icon: Shapes },
  { to: '/database?section=attributes', label: 'Attribute Designer', icon: Table2 },
  { to: '/database?section=relationships', label: 'Relationship Designer', icon: Workflow },
  { to: '/database?section=diagram', label: 'ER Diagram', icon: Network },
  { to: '/database?section=schema', label: 'Database Schema', icon: Database },
  { to: '/database?section=normalization', label: 'Normalization', icon: Scale },
  { to: '/database?section=indexes', label: 'Indexes & Constraints', icon: KeyRound },
  { to: '/database?section=sql', label: 'SQL Generator', icon: Braces },
  { to: '/database?section=docs', label: 'Documentation', icon: BookOpen },
  { to: '/database?section=versions', label: 'Version History', icon: History },
  { to: '/database?section=approval', label: 'Approval', icon: CheckCircle2 },
]

const secondaryNav: NavEntry[] = [{ to: '/settings', label: 'Settings', icon: Settings }]

interface SidebarProps {
  collapsed: boolean
  mobileOpen: boolean
  onToggle: () => void
  onMobileClose: () => void
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 overflow-hidden">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-[var(--accent)] text-white">
        <FileText size={15} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[14.5px] font-semibold tracking-tight text-text">ReqForge</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-text-subtle">
            Requirement Engineering
          </span>
        </span>
      )}
    </div>
  )
}

function NavItem({ entry, collapsed, onMobileClose }: { entry: NavEntry; collapsed: boolean; onMobileClose: () => void }) {
  const Icon = entry.icon
  return (
    <NavLink
      to={entry.to}
      end={entry.end}
      onClick={onMobileClose}
      title={collapsed ? entry.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors',
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
            : 'text-text-secondary hover:bg-surface-3 hover:text-text',
          collapsed && 'justify-center px-0',
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r',
              isActive ? 'bg-[var(--accent)]' : 'bg-transparent',
            )}
          />
          <Icon size={16} strokeWidth={1.9} className="shrink-0" aria-hidden />
          {!collapsed && <span className="truncate">{entry.label}</span>}
        </>
      )}
    </NavLink>
  )
}

export function Sidebar({ collapsed, mobileOpen, onToggle, onMobileClose }: SidebarProps) {
  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-30 bg-black/40 transition-opacity lg:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onMobileClose}
        aria-hidden
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-surface transition-all duration-200 lg:static',
          collapsed ? 'w-[68px]' : 'w-[236px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
        aria-label="Primary navigation"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <Logo compact={collapsed} />
          <button
            onClick={onToggle}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden cursor-pointer rounded-md p-1.5 text-text-subtle transition-colors hover:bg-surface-3 hover:text-text lg:block"
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {primaryNav.map((entry) => (
            <NavItem key={entry.to} entry={entry} collapsed={collapsed} onMobileClose={onMobileClose} />
          ))}

          <div className="pt-2">
            <div className="mx-1 mb-1.5 border-t border-border" />
            {!collapsed && (
              <p className="px-2.5 pb-1 text-[9.5px] font-semibold uppercase leading-tight tracking-[0.12em] text-text-subtle">
                Phase 2 — Database Architecture
              </p>
            )}
            {phase2Nav.map((entry) => (
              <NavItem key={entry.to} entry={entry} collapsed={collapsed} onMobileClose={onMobileClose} />
            ))}
          </div>

          <div className="pt-2">
            <div className="mx-1 mb-1.5 border-t border-border" />
            {secondaryNav.map((entry) => (
              <NavItem key={entry.to} entry={entry} collapsed={collapsed} onMobileClose={onMobileClose} />
            ))}
          </div>
        </nav>

        {!collapsed && (
          <div className="border-t border-border px-4 py-3.5">
            <p className="text-[11.5px] leading-relaxed text-text-subtle">
              Structured requirements → approved SRS → validated database architecture. Every AI suggestion stays
              unconfirmed until you accept it.
            </p>
          </div>
        )}
      </aside>
    </>
  )
}
