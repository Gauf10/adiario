import { useState, useEffect } from 'react'
import type { User } from 'firebase/auth'
import { onAuthChange, loginWithGoogle, logout } from '../lib/auth'
import { migrateUserData } from '../lib/migrate'
import { OWNER_UIDS } from '../config'

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const unsub = onAuthChange((u) => {
      if (u && !OWNER_UIDS.includes(u.uid)) {
        logout()
        setUser(null)
        setBlocked(true)
        setLoading(false)
        return
      }
      setUser(u)
      setBlocked(false)
      if (u) {
        // La migración es best-effort y nunca retiene la pantalla de inicio más de 4 s
        Promise.race([
          migrateUserData(u).catch(() => {}),
          new Promise((r) => setTimeout(r, 4000)),
        ]).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })
    return unsub
  }, [])

  return {
    user,
    loading,
    blocked,
    login: loginWithGoogle,
    logout,
  }
}
