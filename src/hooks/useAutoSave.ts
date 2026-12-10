import { useRef, useCallback, useEffect, useState } from 'react'
import type { SaveStatus } from '../types/journal'

interface AutoSaveOptions {
  save: () => Promise<boolean>
  delay?: number
}

export function useAutoSave({ save, delay = 2000 }: AutoSaveOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>()
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null)

  const markSaved = useCallback((ok: boolean) => {
    setStatus(ok ? 'saved' : 'saved-local')
    setLastSavedAt(Date.now())
  }, [])

  const triggerSave = useCallback(() => {
    setStatus('unsaved')
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      setStatus('saving')
      try {
        const ok = await save()
        markSaved(ok)
      } catch {
        setStatus('error')
      }
    }, delay)
  }, [save, delay, markSaved])

  const forceSave = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setStatus('saving')
    try {
      const ok = await save()
      markSaved(ok)
    } catch {
      setStatus('error')
    }
  }, [save, markSaved])

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        if (timerRef.current) clearTimeout(timerRef.current)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])

  return { status, lastSavedAt, triggerSave, forceSave }
}
