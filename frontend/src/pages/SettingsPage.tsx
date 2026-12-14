import { CheckCircle2, KeyRound, LogOut, Moon, Sun, User } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Field, Input } from '@/components/common/Form'
import { useAuth } from '@/context/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { changePassword, updateMe } from '@/services/api'
import { ApiError } from '@/services/client'

function Notice({ kind, text }: { kind: 'ok' | 'err'; text: string }) {
  return <p className={`rounded-md px-3 py-2 text-[12.5px] ${kind === 'ok' ? 'bg-[var(--success-soft)] text-[var(--success)]' : 'bg-[var(--danger-soft)] text-[var(--danger)]'}`} role="status">{text}</p>
}

export function SettingsPage() {
  const { user, logout, refreshUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [profileMsg, setProfileMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [pwMsg, setPwMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [currentPw, setCurrentPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (user) { setName(user.name); setEmail(user.email) } }, [user])

  async function saveProfile(e: FormEvent) {
    e.preventDefault(); setBusy(true); setProfileMsg(null)
    try { await updateMe({ name: name.trim(), email: email.trim() }); await refreshUser(); setProfileMsg({ kind: 'ok', text: 'Profile updated.' }) }
    catch (err) { setProfileMsg({ kind: 'err', text: err instanceof ApiError ? err.message : 'Could not update profile.' }) }
    finally { setBusy(false) }
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault(); setPwMsg(null)
    if (newPw !== confirmPw) { setPwMsg({ kind: 'err', text: 'New passwords do not match.' }); return }
    setBusy(true)
    try { await changePassword(currentPw, newPw); setCurrentPw(''); setNewPw(''); setConfirmPw(''); setPwMsg({ kind: 'ok', text: 'Password changed.' }) }
    catch (err) { setPwMsg({ kind: 'err', text: err instanceof ApiError ? err.message : 'Could not change password.' }) }
    finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-3xl px-5 py-6">
      <h1 className="text-[19px] font-semibold tracking-tight text-text">Settings</h1>
      <p className="mt-1 text-[13px] text-text-secondary">Manage your account and preferences.</p>

      <form onSubmit={saveProfile} className="card mt-5 p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-text"><User size={15} className="text-[var(--accent-text)]" /> Profile</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        </div>
        {profileMsg && <div className="mt-4"><Notice {...profileMsg} /></div>}
        <div className="mt-4 flex justify-end"><Button variant="primary" type="submit" loading={busy} icon={<CheckCircle2 size={14} />}>Save profile</Button></div>
      </form>

      <form onSubmit={savePassword} className="card mt-4 p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-text"><KeyRound size={15} className="text-[var(--accent-text)]" /> Change password</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Field label="Current password"><Input type="password" required autoComplete="current-password" value={currentPw} onChange={(e) => setCurrentPw(e.target.value)} /></Field>
          <Field label="New password"><Input type="password" required minLength={8} autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} /></Field>
          <Field label="Confirm new"><Input type="password" required minLength={8} autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} /></Field>
        </div>
        {pwMsg && <div className="mt-4"><Notice {...pwMsg} /></div>}
        <div className="mt-4 flex justify-end"><Button variant="secondary" type="submit" loading={busy}>Change password</Button></div>
      </form>

      <div className="card mt-4 p-5">
        <h2 className="flex items-center gap-2 text-[14px] font-semibold text-text">{theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />} Appearance</h2>
        <div className="mt-4 flex gap-2">
          <Button variant={theme === 'light' ? 'primary' : 'secondary'} size="sm" onClick={() => setTheme('light')} icon={<Sun size={13} />}>Light</Button>
          <Button variant={theme === 'dark' ? 'primary' : 'secondary'} size="sm" onClick={() => setTheme('dark')} icon={<Moon size={13} />}>Dark</Button>
        </div>
      </div>

      <div className="card mt-4 flex flex-wrap items-center justify-between gap-3 border-[color-mix(in_srgb,var(--danger)_30%,var(--border))] p-5">
        <div>
          <h2 className="text-[14px] font-semibold text-text">Session</h2>
          <p className="mt-0.5 text-[12.5px] text-text-secondary">Signed in as {user?.email}. Signing out clears your token on this device.</p>
        </div>
        <Button variant="danger" icon={<LogOut size={14} />} onClick={() => { logout(); navigate('/login') }}>Sign out</Button>
      </div>
    </div>
  )
}
