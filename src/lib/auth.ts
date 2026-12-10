import {
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  linkWithCredential,
  type User,
} from 'firebase/auth'
import { auth, googleProvider } from './firebase'

export function onAuthChange(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb)
}

// Popup: el login con redirect no completa en este entorno. Los mensajes de
// "Cross-Origin-Opener-Policy" que deja el popup en consola son ruido benigno
// que emite Google (no afectan el funcionamiento).
export async function loginWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider)
  return result.user
}

export function emailKey(email: string): string {
  return email.trim().toLowerCase()
}

export function userKey(user: User): string {
  return user.email ? emailKey(user.email) : user.uid
}

export async function loginWithPassword(email: string, password: string): Promise<User> {
  const normalized = emailKey(email)
  try {
    const cred = await signInWithEmailAndPassword(auth, normalized, password)
    return cred.user
  } catch (err) {
    const code = (err as { code?: string })?.code || ''
    if (code === 'auth/user-not-found') {
      try {
        const cred = await createUserWithEmailAndPassword(auth, normalized, password)
        return cred.user
      } catch (err2) {
        const code2 = (err2 as { code?: string })?.code || ''
        if (code2 === 'auth/email-already-in-use') {
          // La cuenta ya existe con Google: vincular la contraseña al mismo usuario
          const result = await signInWithPopup(auth, googleProvider)
          const credential = EmailAuthProvider.credential(normalized, password)
          await linkWithCredential(result.user, credential)
          return result.user
        }
        throw err2
      }
    }
    throw err
  }
}

export async function logout(): Promise<void> {
  await signOut(auth)
}
