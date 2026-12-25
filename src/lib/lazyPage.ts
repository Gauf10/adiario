import { lazy, type ComponentType } from 'react'

const PAGE_KEY = 'adiario_abrir_pagina'
const RELOAD_KEY = 'adiario_recarga_version'

/** Página que se estaba abriendo cuando hubo que recargar (se lee una sola vez). */
export function takePendingPage(): string | null {
  try {
    const page = sessionStorage.getItem(PAGE_KEY)
    sessionStorage.removeItem(PAGE_KEY)
    return page
  } catch {
    return null
  }
}

/**
 * Carga una página bajo demanda. Si se publicó una versión nueva con la app
 * abierta, el archivo de la versión vieja ya no existe: se recarga una vez y se
 * vuelve a la misma página. Si vuelve a fallar, lo muestra PageErrorBoundary.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyPage<T extends ComponentType<any>>(page: string, load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await load()
    } catch (err) {
      try {
        const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0)
        if (!navigator.onLine || Date.now() - last < 60_000) throw err
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
        sessionStorage.setItem(PAGE_KEY, page)
      } catch {
        throw err
      }
      // Margen para que termine de guardarse lo último que se escribió
      await new Promise((r) => setTimeout(r, 1000))
      window.location.reload()
      return new Promise<never>(() => {})
    }
  })
}
