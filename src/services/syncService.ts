import { get, set } from 'idb-keyval'

// Copia local de cada mes leído, para mostrar algo si no hay conexión.
export async function saveToCache(key: string, data: unknown): Promise<void> {
  await set(`adiario_${key}`, data)
}

export async function getFromCache<T>(key: string): Promise<T | null> {
  return (await get(`adiario_${key}`)) || null
}
