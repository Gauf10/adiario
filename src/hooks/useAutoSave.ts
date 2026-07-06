import { useRef, useCallback, useEffect, useState } from 'react'
import type { SaveStatus } from '../types/journal'

interface AutoSaveOptions {
  save: () => Promise<void>
  delay?: number
}

export function useAutoSave({ save, delay = 2000 }: AutoSaveOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout>>()
  const [status, setStatus] = useState<SaveStatus>('saved')

  const triggerSave = useCallback(() => {
    setStatus('unsaved')
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(async () => {
      setStatus('saving')
      try {
        await save()
        setStatus('saved')
      } catch {
        setStatus('error')
      }
    }, delay)
  }, [save, delay])

  const forceSave = useCallback(async () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setStatus('saving')
    try {
      await save()
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }, [save])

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

  return { status, triggerSave, forceSave }
}
