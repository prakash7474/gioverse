import {
  Database,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Map as MapIcon,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Satellite,
  Settings,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/utils/cn'

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/data', label: 'Data Explorer', icon: Database },
  { to: '/assistant', label: 'AI GIS Assistant', icon: MessageSquareText },
  { to: '/map', label: 'Map Workspace', icon: MapIcon },
  { to: '/satellite', label: 'Satellite Analysis', icon: Satellite },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
]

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
        <MapIcon size={15} strokeWidth={2.2} />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[14.5px] font-semibold tracking-tight text-text">
            Gioverse
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-text-subtle">
            GIS Intelligence
          </span>
        </span>
      )}
    </div>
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
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onMobileClose}
              title={collapsed ? label : undefined}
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
                  <Icon
                    size={16}
                    strokeWidth={1.9}
                    className="shrink-0"
                    aria-hidden
                  />
                  {!collapsed && <span className="truncate">{label}</span>}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {!collapsed && (
          <div className="border-t border-border px-4 py-3.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-text-secondary">Workspace storage</span>
              <span className="mono-num text-text-subtle">6.4 / 10 GB</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full w-[64%] rounded-full bg-[var(--accent)]" />
            </div>
          </div>
        )}
      </aside>
    </>
  )
}
