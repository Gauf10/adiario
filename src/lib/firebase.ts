import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider } from 'firebase/auth'
import { initializeFirestore, persistentLocalCache, persistentSingleTabManager } from 'firebase/firestore'
import { getStorage } from 'firebase/storage'
import { firebaseConfig } from '../config'

const app = initializeApp(firebaseConfig)

// Transporte estándar (WebChannel) + persistencia de una sola pestaña.
// El long-polling forzado + multi-tab perdía los acuses de escritura:
// los writes caían en el server pero el SDK los reportaba como fallidos
// ("Solo local" con datos ya guardados).
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentSingleTabManager(undefined),
  }),
})

export const auth = getAuth(app)
// Resuelve cuando el estado de auth ya está inicializado (token restaurado).
// Firestore espera esto antes de la primera operación para evitar el race
// que producía "Missing or insufficient permissions" con request.auth == null.
export const authReady = getAuth(app).authStateReady()
export const storage = getStorage(app)
export const googleProvider = new GoogleAuthProvider()
