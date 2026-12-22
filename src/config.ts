// La configuración web de Firebase no es secreta: viaja en la app publicada y
// solo indica a qué proyecto conectarse. Los datos los protegen
// firestore.rules y storage.rules. Acá nunca van tokens ni contraseñas.
export const firebaseConfig = {
  apiKey: 'AIzaSyD_zACw_cZZdlcvrI1K54_NBk_crm-XdHs',
  authDomain: 'adiario.firebaseapp.com',
  projectId: 'adiario',
  storageBucket: 'adiario.firebasestorage.app',
  messagingSenderId: '1066835639879',
  appId: '1:1066835639879:web:58be9bf2496ec57cbb7b62',
}

// Usuarios de Firebase que pueden entrar. Si cambia, actualizar también storage.rules.
export const OWNER_UIDS: readonly string[] = ['KOQvLygSXOSi31CbOBVpArdwXvJ2']
