import { useState, useEffect } from 'react'
import type { User } from 'firebase/auth'
import { onAuthChange, loginWithGoogle, logout } from '../lib/auth'
import { migrateUserData } from '../lib/migrate'

function getAuthorizedEmails(): Set<string> | null {
  const raw = import.meta.env.VITE_AUTHORIZED_EMAILS as string | undefined
  if (!raw) return null
  return new Set(raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [blocked, setBlocked] = useState(false)
  const [authorized] = useState(getAuthorizedEmails)

  useEffect(() => {
    const unsub = onAuthChange((u) => {
      if (u && authorized && !authorized.has(u.email?.toLowerCase() ?? '')) {
        logout()
        setUser(null)
        setBlocked(true)
        setLoading(false)
        return
      }
      setUser(u)
      setBlocked(false)
      if (u) {
        migrateUserData(u).catch(() => {
          // La migración es best-effort: si falla, se reintenta en el próximo inicio
        }).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })
    return unsub
  }, [authorized])

  return {
    user,
    loading,
    blocked,
    login: loginWithGoogle,
    logout,
  }
}
