import {
  Bell,
  CheckCircle2,
  Database,
  Map as MapIcon,
  Moon,
  Server,
  Sun,
  User,
} from 'lucide-react'
import { useState } from 'react'
import { PageBody, PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/common/Badge'
import { Button } from '@/components/common/Button'
import { Panel } from '@/components/common/Card'
import { Field, Input, Select } from '@/components/common/Form'
import { useTheme } from '@/hooks/useTheme'
import { USE_MOCK } from '@/services/client'
import { baseMaps } from '@/components/maps/basemaps'
import { cn } from '@/utils/cn'

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-5 w-9 shrink-0 cursor-pointer rounded-full border transition-colors',
        checked
          ? 'border-transparent bg-[var(--accent)]'
          : 'border-border bg-surface-3',
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all',
          checked ? 'left-[18px]' : 'left-0.5',
        )}
      />
    </button>
  )
}

function SettingRow({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof User
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-border px-5 py-4 last:border-0">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-surface-2 text-text-subtle">
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-text">{title}</p>
        <p className="mt-0.5 text-[12px] text-text-secondary">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [email, setEmail] = useState('arun@gioverse.io')
  const [org, setOrg] = useState('Geo Intelligence Lab')
  const [defaultBase, setDefaultBase] = useState('light')
  const [saved, setSaved] = useState(false)
  const [prefs, setPrefs] = useState({
    emailNotifications: true,
    jobAlerts: true,
    weeklyDigest: false,
    autoPreview: true,
  })

  const saveProfile = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2200)
  }

  return (
    <>
      <PageHeader
        title="Settings"
        description="Account preferences, appearance and backend connection status."
        actions={
          <Badge tone={USE_MOCK ? 'warning' : 'success'}>
            {USE_MOCK ? 'Mock data mode' : 'Backend connected'}
          </Badge>
        }
      />

      <PageBody className="max-w-4xl space-y-5">
        <Panel title="Profile" description="How you appear across the workspace">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Display name" htmlFor="set-name">
              <Input id="set-name" defaultValue="Arun Raghavan" />
            </Field>
            <Field label="Email" htmlFor="set-email">
              <Input
                id="set-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field label="Organisation" htmlFor="set-org">
              <Input id="set-org" value={org} onChange={(e) => setOrg(e.target.value)} />
            </Field>
            <Field label="Role" htmlFor="set-role">
              <Select id="set-role" defaultValue="analyst">
                <option value="analyst">GIS Analyst</option>
                <option value="manager">Project Manager</option>
                <option value="viewer">Viewer</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button variant="primary" onClick={saveProfile}>
              Save changes
            </Button>
            {saved && (
              <span className="flex items-center gap-1.5 text-[12.5px] text-[var(--success)]">
                <CheckCircle2 size={14} /> Profile updated
              </span>
            )}
          </div>
        </Panel>

        <Panel title="Appearance" description="Theme and default cartography">
          <SettingRow
            icon={theme === 'dark' ? Moon : Sun}
            title="Interface theme"
            description="Switch between light and dark appearance."
          >
            <div className="flex rounded-lg border border-border p-1">
              {(['light', 'dark'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setTheme(mode)}
                  className={cn(
                    'cursor-pointer rounded-md px-3 py-1.5 text-[12.5px] font-medium capitalize transition-colors',
                    theme === mode
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-text-secondary hover:text-text',
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </SettingRow>

          <SettingRow
            icon={MapIcon}
            title="Default base map"
            description="Applied when opening the map workspace."
          >
            <Select
              value={defaultBase}
              onChange={(e) => setDefaultBase(e.target.value)}
              className="w-44"
              aria-label="Default base map"
            >
              {baseMaps.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.label}
                </option>
              ))}
            </Select>
          </SettingRow>
        </Panel>

        <Panel title="Notifications" description="What we email you about">
          <SettingRow
            icon={Bell}
            title="Analysis completed"
            description="Notify when a long-running workflow finishes."
          >
            <Toggle
              checked={prefs.jobAlerts}
              onChange={(v) => setPrefs((p) => ({ ...p, jobAlerts: v }))}
              label="Analysis notifications"
            />
          </SettingRow>
          <SettingRow
            icon={Bell}
            title="Dataset validation failures"
            description="Alert when an upload fails validation."
          >
            <Toggle
              checked={prefs.emailNotifications}
              onChange={(v) => setPrefs((p) => ({ ...p, emailNotifications: v }))}
              label="Validation notifications"
            />
          </SettingRow>
          <SettingRow
            icon={Bell}
            title="Weekly activity digest"
            description="Summary of projects, datasets and analyses."
          >
            <Toggle
              checked={prefs.weeklyDigest}
              onChange={(v) => setPrefs((p) => ({ ...p, weeklyDigest: v }))}
              label="Weekly digest"
            />
          </SettingRow>
        </Panel>

        <Panel title="Backend connection" description="FastAPI service used for GIS processing">
          <SettingRow
            icon={Server}
            title={USE_MOCK ? 'Running on mock services' : 'Connected to FastAPI'}
            description={
              USE_MOCK
                ? 'VITE_API_BASE_URL is not set, so the UI serves clearly labelled sample data from the service abstraction layer.'
                : `Requests are sent to ${import.meta.env.VITE_API_BASE_URL}.`
            }
          >
            <Badge tone={USE_MOCK ? 'warning' : 'success'}>
              {USE_MOCK ? 'Mock' : 'Live'}
            </Badge>
          </SettingRow>
          <SettingRow
            icon={Database}
            title="Expected endpoints"
            description="POST /api/projects · POST /api/datasets/upload · GET /api/datasets · POST /api/assistant/query · GET /api/analysis/{id} · GET /api/maps/{id} · GET /api/reports/{id}"
          >
            <Badge tone="neutral">REST</Badge>
          </SettingRow>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="API base URL" htmlFor="set-api" hint="env: VITE_API_BASE_URL">
              <Input
                id="set-api"
                defaultValue={USE_MOCK ? '/api (not configured)' : import.meta.env.VITE_API_BASE_URL}
                disabled
              />
            </Field>
            <Field label="Auth token" htmlFor="set-token" hint="Stored in localStorage">
              <Input id="set-token" type="password" defaultValue="••••••••••••" disabled />
            </Field>
          </div>
        </Panel>
      </PageBody>
    </>
  )
}
