import { FileText, KeyRound, Lock, Sparkles, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '@/components/common/Button'
import { Field, Input } from '@/components/common/Form'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/services/client'

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--accent)] text-white"><FileText size={18} /></span>
          <span className="flex flex-col leading-tight">
            <span className="text-[17px] font-semibold tracking-tight text-text">ReqForge</span>
            <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-text-subtle">Requirement Engineering</span>
          </span>
        </div>
        <div className="card p-6 shadow-[var(--shadow-md)]">{children}</div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('demo@reqforge.dev')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!loading && user) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null)
    try { await login(email, password); navigate('/') }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not sign in.') }
    finally { setBusy(false) }
  }

  return (
    <Shell>
      <h1 className="text-[16px] font-semibold text-text">Welcome back</h1>
      <p className="mt-1 text-[12.5px] text-text-secondary">Sign in to continue your requirement work.</p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Password"><Input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" /></Field>
        {error && <p className="rounded-md border border-transparent bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={busy} icon={<KeyRound size={14} />}>Sign in</Button>
      </form>
      <p className="mt-4 text-center text-[12.5px] text-text-secondary">
        No account yet? <Link to="/register" className="font-medium text-[var(--accent-text)] hover:underline">Create one</Link>
      </p>
      <div className="mt-5 flex items-start gap-2 rounded-md bg-surface-2 px-3 py-2.5 text-[11.5px] leading-relaxed text-text-secondary">
        <Sparkles size={13} className="mt-0.5 shrink-0 text-[var(--accent)]" />
        <span>Demo workspace is pre-filled with <strong className="text-text">demo@reqforge.dev</strong> — enter the demo password you were given, or register a new account.</span>
      </div>
    </Shell>
  )
}

export function RegisterPage() {
  const { user, loading, register } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!loading && user) return <Navigate to="/" replace />

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null)
    try { await register(name, email, password); navigate('/') }
    catch (err) { setError(err instanceof ApiError ? err.message : 'Could not create your account.') }
    finally { setBusy(false) }
  }

  return (
    <Shell>
      <h1 className="text-[16px] font-semibold text-text">Create your account</h1>
      <p className="mt-1 text-[12.5px] text-text-secondary">Start turning project ideas into approved specifications.</p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <Field label="Full name"><Input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Cooper" /></Field>
        <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></Field>
        <Field label="Password" hint="8+ characters"><Input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a strong password" /></Field>
        {error && <p className="rounded-md bg-[var(--danger-soft)] px-3 py-2 text-[12.5px] text-[var(--danger)]" role="alert">{error}</p>}
        <Button type="submit" variant="primary" className="w-full" loading={busy} icon={<User size={14} />}>Create account</Button>
      </form>
      <p className="mt-4 text-center text-[12.5px] text-text-secondary">
        Already registered? <Link to="/login" className="font-medium text-[var(--accent-text)] hover:underline">Sign in</Link>
      </p>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-text-subtle"><Lock size={11} /> Passwords are hashed server-side; API keys never reach the browser.</p>
    </Shell>
  )
}
