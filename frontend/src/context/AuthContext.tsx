import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchMe, login as loginReq, register as registerReq } from '@/services/api'
import { tokenStore } from '@/services/client'
import type { AuthUser } from '@/types'

interface AuthState {
  user: AuthUser | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const Ctx = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!tokenStore.get()) { setLoading(false); return }
    fetchMe().then(setUser).catch(() => { tokenStore.clear(); setUser(null) }).finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginReq(email, password)
    tokenStore.set(res.token); setUser(res.user)
  }, [])
  const register = useCallback(async (name: string, email: string, password: string) => {
    const res = await registerReq(name, email, password)
    tokenStore.set(res.token); setUser(res.user)
  }, [])
  const logout = useCallback(() => { tokenStore.clear(); setUser(null) }, [])
  const refreshUser = useCallback(async () => { setUser(await fetchMe()) }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout, refreshUser }), [user, loading, login, register, logout, refreshUser])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
