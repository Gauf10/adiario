import { useState } from 'react'
import { loginWithGoogle, loginWithPassword } from '../../lib/auth'

function getAuthorizedEmail(): string {
  const raw = import.meta.env.VITE_AUTHORIZED_EMAILS as string | undefined
  if (!raw) return ''
  return raw.split(',')[0].trim()
}

export default function LoginScreen() {
  const [email, setEmail] = useState(getAuthorizedEmail)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleGoogle = async () => {
    setBusy(true)
    setError('')
    try {
      await loginWithGoogle()
    } catch {
      setError('No se pudo iniciar sesión con Google. Probá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('Ingresá tu email y contraseña.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await loginWithPassword(email, password)
    } catch (err) {
      const code = (err as { code?: string })?.code || ''
      if (code === 'auth/email-already-in-use' || code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/invalid-login-credentials') {
        setError('Contraseña incorrecta. Si es tu primera vez con contraseña, inicíala con Google y luego configurala, o creá tu contraseña acá.')
      } else if (code === 'auth/weak-password') {
        setError('La contraseña debe tener al menos 6 caracteres.')
      } else {
        setError('No se pudo iniciar sesión. Revisá los datos y probá de nuevo.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-icon">
          <svg width="48" height="48" viewBox="0 0 100 100" fill="none">
            <rect width="100" height="100" rx="20" fill="#27D3CC" />
            <path d="M25 30h50v40H25z" fill="none" stroke="#fff" strokeWidth="3" rx="2" />
            <line x1="35" y1="45" x2="65" y2="45" stroke="#fff" strokeWidth="2" />
            <line x1="35" y1="55" x2="55" y2="55" stroke="#fff" strokeWidth="2" />
          </svg>
        </div>
        <h1>A diario</h1>
        <p className="login-subtitle">Tu diario personal privado</p>

        <button className="btn btn-google" onClick={handleGoogle} disabled={busy}>
          <svg width="20" height="20" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Iniciar sesión con Google
        </button>

        <div className="login-divider">
          <span>o con contraseña</span>
        </div>

        <form className="login-form" onSubmit={handlePasswordSubmit}>
          <input
            type="email"
            className="login-input"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setError('') }}
            placeholder="Email"
            autoComplete="username"
            autoCapitalize="none"
          />
          <input
            type="password"
            className="login-input"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError('') }}
            placeholder="Contraseña"
            autoComplete="current-password"
          />
          <button className="btn btn-primary" type="submit" disabled={busy}>
            Entrar
          </button>
        </form>

        {error && <p className="login-error">{error}</p>}

        <p className="login-privacy">
          Tus datos son privados. Solo vos podés acceder a tu diario.
        </p>
      </div>
    </div>
  )
}
