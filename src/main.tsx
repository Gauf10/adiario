import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

// Firebase Auth mantiene un iframe oculto hacia el authDomain para el sync de
// sesión. Cuando ese canal de mensajes se cierra (entornos con extensiones,
// COOP, etc.) el SDK lanza una promesa sin capturar con este mensaje. Es ruido
// benigno: no afecta login ni guardado. Se suprime para no ensuciar la consola.
window.addEventListener('unhandledrejection', (e) => {
  const msg =
    (e.reason && (e.reason.message || String(e.reason))) || ''
  if (
    msg.includes('message channel closed before a response') ||
    msg.includes('A listener indicated an asynchronous response')
  ) {
    e.preventDefault()
  }
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
