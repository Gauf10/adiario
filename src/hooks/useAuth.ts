import { useState, useEffect } from 'react'
import type { User } from 'firebase/auth'
import { onAuthChange, loginWithGoogle, logout } from '../lib/auth'

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthChange((u) => {
      setUser(u)
      setLoading(false)
    })
    return unsub
  }, [])

  return {
    user,
    loading,
    login: loginWithGoogle,
    logout,
  }
}
