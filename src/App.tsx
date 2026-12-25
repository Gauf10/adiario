import { useState, useEffect, useCallback, useRef, Suspense } from 'react'
import type { User } from 'firebase/auth'
import { useAuth } from './hooks/useAuth'
import { useJournal } from './hooks/useJournal'
import { useAutoSave } from './hooks/useAutoSave'
import { useTracker } from './hooks/useTracker'
import LoginScreen from './components/auth/LoginScreen'
import Sidebar from './components/layout/Sidebar'
import DayView from './components/journal/DayView'
import Calendar from './components/journal/Calendar'
const SettingsPage = lazyPage('settings', () => import('./components/settings/SettingsPage'))
const ArchivePage = lazyPage('archive', () => import('./components/settings/ArchivePage'))
const TrackersPage = lazyPage('trackers', () => import('./components/trackers/TrackersPage'))
const LinksPage = lazyPage('links', () => import('./components/journal/LinksPage'))
const GalleryPage = lazyPage('gallery', () => import('./components/gallery/GalleryPage'))
const SearchPage = lazyPage('search', () => import('./components/search/SearchPage'))
import PageErrorBoundary from './components/common/PageErrorBoundary'
import { lazyPage, takePendingPage } from './lib/lazyPage'
import SaveIndicator from './components/common/SaveIndicator'
import { hasMeals } from './utils/markdown'
import { today, dateToMonth } from './utils/date'
import { getMonthEntry, moveMisplacedDay } from './services/journalService'
import { saveDraft, getDraft, clearExpiredDrafts, clearDraftIfNotNewer } from './services/draftService'
import { shouldUseDraft } from './utils/draftPick'
import { userKey } from './lib/auth'
import { replaceAnchor, removeImage, replaceImageSrc, storagePathFromUrl } from './lib/htmlEdit'
import { uploadPhoto, deletePhoto } from './lib/storage'
import { newestEntry, normalizeMonths, joinTyped } from './utils/monthData'
import type { JournalEntry, MonthData, Meals } from './types/journal'

type Page = 'diary' | 'search' | 'links' | 'gallery' | 'calendar' | 'trackers' | 'archive' | 'settings'

// Se lee una vez al arrancar: viene de una recarga por versión nueva
const initialPage = (takePendingPage() as Page | null) || 'diary'

function AppShell({ user, logout }: { user: User; logout: () => Promise<void> }) {
  const {
    currentMonth,
    monthData,
    loadMonth,
    saveEntry,
    getEntry,
    exportAll,
  } = useJournal(user)
  const { trackers, reflectionPrompts, drinkKeywords, extraStopWords, updateTrackers, updateReflectionPrompts, updateDrinkKeywords, updateExtraStopWords } = useTracker(user)

  const [currentPage, setCurrentPage] = useState<Page>(initialPage)
  const [selectedDate, setSelectedDate] = useState(() => today())
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768)
  const contentRef = useRef<string>('')
  const dirtyRef = useRef(false)
  const emptyConfirmedRef = useRef<Record<string, boolean>>({})
  const [verifiedEntry, setVerifiedEntry] = useState<JournalEntry | null>(null)
  const verifiedRef = useRef(verifiedEntry)
  verifiedRef.current = verifiedEntry
  const [meals, setMealsState] = useState<Meals>({})
  const mealsRef = useRef<Meals>({})
  const setMeals = useCallback((m: Meals) => {
    mealsRef.current = m
    setMealsState(m)
  }, [])
  const selectedDateRef = useRef(selectedDate)
  selectedDateRef.current = selectedDate
  // Día cuyo contenido guardado ya se leyó. Hasta entonces no se sube nada,
  // para no reemplazar lo que había con lo recién tipeado.
  const loadedDateRef = useRef<string | null>(null)
  const loadSeqRef = useRef(0)
  const lastEditRef = useRef(0)
  const [loadVersion, setLoadVersion] = useState(0)
  const [trackerMonth, setTrackerMonth] = useState(() => currentMonth)
  const [trackerMonthData, setTrackerMonthData] = useState<MonthData | null>(null)
  const [saveTimes, setSaveTimes] = useState<Record<string, { serverAt?: number; localAt?: number }>>({})


  // Reintentos de guardados fallidos: si una escritura no llega al server
  // (p. ej. race de auth al arrancar, offline), se reintenta con backoff
  // hasta que cae, y de nuevo al reconectar o volver a foco.
  const retryRef = useRef(new Map<string, { entry: JournalEntry; attempt: number; timer: ReturnType<typeof setTimeout> }>())

  const recordSave = useCallback(
    async (date: string, entry: JournalEntry): Promise<boolean> => {
      const startedAt = Date.now()
      // El día en pantalla queda siempre con lo último guardado: si no, al ir a
      // otra página y volver, el editor mostraba la versión con la que se abrió.
      if (date === selectedDateRef.current) {
        setVerifiedEntry((prev) => (prev?.date === date ? newestEntry(prev, entry) : entry))
      }
      const ok = await saveEntry(date, entry)
      const now = Date.now()
      // Llegó al servidor: el borrador local (si no es más nuevo) ya no hace falta
      if (ok) clearDraftIfNotNewer(date, startedAt).catch(() => {})
      setSaveTimes((prev) => {
        const cur = prev[date] || {}
        return {
          ...prev,
          [date]: {
            ...cur,
            localAt: now,
            serverAt: ok ? now : cur.serverAt,
          },
        }
      })
      if (ok) {
        const cur = retryRef.current.get(date)
        if (cur?.timer) clearTimeout(cur.timer)
        retryRef.current.delete(date)
      } else {
        const cur = retryRef.current.get(date)
        const attempt = (cur?.attempt || 0) + 1
        if (attempt <= 10) {
          if (cur?.timer) clearTimeout(cur.timer)
          const delay = Math.min(3000 * Math.pow(1.5, attempt), 45000)
          const timer = setTimeout(() => {
            recordSave(date, entry)
          }, delay)
          retryRef.current.set(date, { entry, attempt, timer })
        } else {
          retryRef.current.delete(date)
        }
      }
      return ok
    },
    [saveEntry]
  )

  const retryAllPending = useCallback(() => {
    const pending = [...retryRef.current.entries()]
    for (const [, p] of retryRef.current) {
      if (p.timer) clearTimeout(p.timer)
    }
    retryRef.current.clear()
    for (const [date, p] of pending) {
      recordSave(date, p.entry)
    }
  }, [recordSave])

  useEffect(() => {
    const onOnline = () => retryAllPending()
    const onVisible = () => {
      if (!document.hidden) retryAllPending()
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [retryAllPending])

  const handleSave = useCallback(async () => {
    const date = selectedDate
    const content = contentRef.current
    // Por ref: el guardado diferido puede correr con una versión anterior de esta función
    const existingEntry = verifiedRef.current?.date === date ? verifiedRef.current : getEntry(date)

    if (!dirtyRef.current) {
      // Sin edición local: jamás pisar el día con lo que haya en contentRef
      // (puede estar vacío si el load no terminó o la caché del mes está vieja).
      return true
    }

    const dayMeals = mealsRef.current

    if (loadedDateRef.current !== date) {
      // Todavía no se leyó lo guardado: solo borrador; al terminar la lectura se une y se sube.
      await saveDraft(date, { content, meals: dayMeals, partial: true })
      return false
    }

    if (!content && existingEntry?.content && !emptyConfirmedRef.current[date]) {
      const ok = window.confirm('Este día ya tiene contenido guardado. ¿Vaciar el día?')
      if (!ok) return true
      emptyConfirmedRef.current[date] = true
    }

    await saveDraft(date, { content, meals: dayMeals })
    return recordSave(date, {
      date,
      content,
      photos: existingEntry?.photos || [],
      createdAt: existingEntry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      meals: hasMeals(dayMeals) ? dayMeals : {},
      ignoredTrackers: existingEntry?.ignoredTrackers || [],
    })
  }, [selectedDate, recordSave, getEntry])

  const { triggerSave, forceSave, status: saveStatus } = useAutoSave({
    save: handleSave,
    delay: 4000,
  })

  const handleContentChange = useCallback(
    (content: string) => {
      contentRef.current = content
      dirtyRef.current = true
      lastEditRef.current = Date.now()
      triggerSave()
    },
    [triggerSave]
  )

  const loadDateContent = useCallback(async (date: string) => {
    const seq = ++loadSeqRef.current
    const stale = () => seq !== loadSeqRef.current
    dirtyRef.current = false
    loadedDateRef.current = null
    contentRef.current = ''
    setMeals({})
    emptyConfirmedRef.current = {}
    setVerifiedEntry(null)
    let e = getEntry(date)
    if (!e) {
      const [yy, mm] = date.split('-')
      try {
        const data = await getMonthEntry(userKey(user), yy, mm)
        e = data?.[String(Number(mm))]?.[date] || null
      } catch {
        e = null
      }
    }
    const draft = await getDraft(date)
    // Mientras se leía se pasó a otro día: no mezclar
    if (stale()) return

    const build = (content: string, m: Meals): JournalEntry => ({
      date,
      content,
      photos: e?.photos || [],
      createdAt: e?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      meals: hasMeals(m) ? m : {},
      ignoredTrackers: e?.ignoredTrackers || [],
    })

    // Borrador local más nuevo que el servidor (no se llegó a subir): se recupera
    let content = e?.content || ''
    let dayMeals: Meals = e?.meals || {}
    let pending = false
    if (draft && shouldUseDraft(e, draft)) {
      content = draft.partial ? joinTyped(content, draft.content) : draft.content
      dayMeals = hasMeals(draft.meals) ? { ...dayMeals, ...draft.meals } : dayMeals
      pending = true
    }
    if (dirtyRef.current) {
      // Se empezó a escribir antes de que terminara la lectura: se agrega al final.
      // Si ya había quedado en el borrador, no se repite.
      const base = draft?.partial ? e?.content || '' : content
      content = joinTyped(base, contentRef.current)
      const typed = Object.fromEntries(Object.entries(mealsRef.current).filter(([, v]) => v))
      dayMeals = { ...dayMeals, ...typed }
      pending = true
    }

    loadedDateRef.current = date
    contentRef.current = content
    setMeals(dayMeals)
    if (pending) {
      const restored = build(content, dayMeals)
      setVerifiedEntry(restored)
      setLoadVersion((v) => v + 1)
      recordSave(date, restored)
    } else {
      setVerifiedEntry(e)
    }
  }, [getEntry, user, recordSave, setMeals])

  const handleDateChange = useCallback(
    (delta: number) => {
      forceSave()
      const d = new Date(selectedDate + 'T12:00:00')
      d.setDate(d.getDate() + delta)
      const newDate = d.toISOString().slice(0, 10)
      const newMonth = dateToMonth(newDate)
      if (newMonth !== currentMonth) {
        loadMonth(newMonth)
      }
      setSelectedDate(newDate)
      loadDateContent(newDate)
    },
    [selectedDate, currentMonth, loadMonth, forceSave, loadDateContent]
  )

  const handleSelectDate = useCallback(
    (date: string) => {
      forceSave()
      const newMonth = dateToMonth(date)
      if (newMonth !== currentMonth) {
        loadMonth(newMonth)
      }
      setSelectedDate(date)
      setCurrentPage('diary')
      loadDateContent(date)
    },
    [currentMonth, loadMonth, forceSave, loadDateContent]
  )

  const handleMealsChange = useCallback(
    (m: Meals) => {
      setMeals(m)
      // Antes se subía el día entero con cada letra: ahora espera, como el texto
      dirtyRef.current = true
      lastEditRef.current = Date.now()
      triggerSave()
    },
    [setMeals, triggerSave]
  )

  const handleTrackersChange = useCallback(
    async (ignored: string[]) => {
      if (loadedDateRef.current !== selectedDate) return false
      const existingEntry = verifiedEntry || getEntry(selectedDate)
      return recordSave(selectedDate, {
        date: selectedDate,
        content: contentRef.current,
        photos: existingEntry?.photos || [],
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: hasMeals(mealsRef.current) ? mealsRef.current : {},
        ignoredTrackers: ignored,
      })
    },
    [selectedDate, verifiedEntry, getEntry, recordSave]
  )

  const updateDayContent = useCallback(
    async (date: string, updater: (content: string) => string): Promise<boolean> => {
      let existing = getEntry(date)
      if (!existing) {
        const [yy, mm] = date.split('-')
        try {
          const data = await getMonthEntry(userKey(user), yy, mm)
          existing = data?.[String(Number(mm))]?.[date] || null
        } catch {
          existing = null
        }
      }
      if (!existing) return false
      // El día abierto puede tener texto todavía sin subir: partir de eso
      const isOpen = loadedDateRef.current === date
      const current = isOpen ? contentRef.current : existing.content || ''
      const newContent = updater(current)
      if (newContent === current) return true
      if (isOpen) contentRef.current = newContent
      return recordSave(date, {
        date,
        content: newContent,
        photos: existing.photos || [],
        createdAt: existing.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: isOpen ? mealsRef.current : existing.meals || {},
        ignoredTrackers: existing.ignoredTrackers || [],
      })
    },
    [getEntry, recordSave, user]
  )

  const handleEditLink = useCallback(
    async (date: string, oldUrl: string, oldText: string, newUrl: string, newText: string) => {
      return updateDayContent(date, (content) =>
        replaceAnchor(content, oldUrl, oldText, newUrl, newText)
      )
    },
    [updateDayContent]
  )

  const handleDeletePhoto = useCallback(
    async (date: string, url: string) => {
      const ok = await updateDayContent(date, (content) => removeImage(content, url))
      if (ok) {
        const path = storagePathFromUrl(url)
        if (path) {
          try {
            await deletePhoto(path)
          } catch (err) {
            console.warn('No se pudo borrar el archivo del Storage:', err)
          }
        }
      }
      return ok
    },
    [updateDayContent]
  )

  const handleReplacePhoto = useCallback(
    async (date: string, oldUrl: string, file: File) => {
      const newUrl = await uploadPhoto(file, date, Date.now() % 100000)
      const ok = await updateDayContent(date, (content) => replaceImageSrc(content, oldUrl, newUrl))
      if (ok) {
        const path = storagePathFromUrl(oldUrl)
        if (path) {
          try {
            await deletePhoto(path)
          } catch (err) {
            console.warn('No se pudo borrar el archivo anterior del Storage:', err)
          }
        }
      } else {
        const newPath = storagePathFromUrl(newUrl)
        if (newPath) {
          try {
            await deletePhoto(newPath)
          } catch {
            // silencioso
          }
        }
      }
      return ok
    },
    [updateDayContent]
  )

  const handleMonthNav = useCallback(
    (delta: number) => {
      const d = new Date()
      const [curY, curM] = currentMonth.split('-').map(Number)
      d.setFullYear(curY, curM - 1 + delta, 1)
      const newMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      loadMonth(newMonth)
    },
    [currentMonth, loadMonth]
  )

  useEffect(() => {
    loadMonth(currentMonth)
    ;(async () => {
      const [yStr, mStr] = currentMonth.split('-')
      try {
        const data = await getMonthEntry(userKey(user), yStr, mStr)
        setTrackerMonthData(data)
      } catch {
        setTrackerMonthData(null)
      }
    })()
    clearExpiredDrafts()
    loadDateContent(selectedDate)
    // El 1/2/2026 quedó guardado dentro de enero y el calendario no lo mostraba
    moveMisplacedDay(userKey(user), '2026-01', '2026-02-01').catch(() => {})
  }, [])

  // Si la app quedó abierta en "hoy" y se vuelve otro día, pasar al día nuevo.
  // Si se escribió hace poco (p. ej. pasada la medianoche) se queda donde está.
  const openedTodayRef = useRef(today())
  useEffect(() => {
    const onReturn = () => {
      if (document.hidden) return
      const now = today()
      if (now === openedTodayRef.current) return
      if (selectedDateRef.current === openedTodayRef.current) {
        if (Date.now() - lastEditRef.current < 2 * 60 * 60 * 1000) return
        forceSave()
        if (dateToMonth(now) !== currentMonth) loadMonth(dateToMonth(now))
        setSelectedDate(now)
        loadDateContent(now)
      }
      openedTodayRef.current = now
    }
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('focus', onReturn)
    return () => {
      document.removeEventListener('visibilitychange', onReturn)
      window.removeEventListener('focus', onReturn)
    }
  }, [currentMonth, loadMonth, forceSave, loadDateContent])

  const exportNormalized = useCallback(async () => normalizeMonths(await exportAll()), [exportAll])

  const handleImported = useCallback(async () => {
    await loadMonth(currentMonth)
    window.location.reload()
  }, [loadMonth, currentMonth])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        forceSave()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [forceSave])

  useEffect(() => {
    const e = getEntry(selectedDate)
    if (!e?.updatedAt) return
    setSaveTimes((prev) => {
      if (prev[selectedDate]?.serverAt || prev[selectedDate]?.localAt) return prev
      return {
        ...prev,
        [selectedDate]: { serverAt: new Date(e.updatedAt).getTime() },
      }
    })
  }, [selectedDate, getEntry])

  const [y, m] = currentMonth.split('-').map(Number)
  const [ty, tm] = trackerMonth.split('-').map(Number)

  const handleTrackerMonthChange = useCallback(
    async (newYear: number, newMonth: number) => {
      const newMonthStr = `${newYear}-${String(newMonth).padStart(2, '0')}`
      setTrackerMonth(newMonthStr)
      const [yStr, mStr] = newMonthStr.split('-')
      try {
        const data = await getMonthEntry(userKey(user), yStr, mStr)
        setTrackerMonthData(data)
      } catch {
        setTrackerMonthData(null)
      }
    },
    [user]
  )

  const userName = user?.displayName || null
  const userPhoto = user?.photoURL || null

  const todayDate = today()
  const isToday = selectedDate === todayDate

  const currentEntry = getEntry(selectedDate)

  return (
    <div className="app-layout">
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}
      <Sidebar
        currentPage={currentPage}
        onNavigate={(page: string) => { if (dirtyRef.current) forceSave(); setCurrentPage(page as Page); setSidebarOpen(false) }}
        onClose={() => setSidebarOpen(false)}
        onLogout={logout}
        userName={userName}
        userPhoto={userPhoto}
        open={sidebarOpen}
      />

      <div className="main-content">
        <header className="topbar">
          <button className="btn btn-icon mobile-menu-btn" onClick={() => setSidebarOpen(v => !v)}>
            ☰
          </button>

          {currentPage === 'diary' && (
            <div className="topbar-center">
              {!isToday && (
                <button className="btn btn-ghost btn-sm" onClick={() => handleSelectDate(todayDate)}>
                  Ir a hoy
                </button>
              )}
            </div>
          )}

          <div className="topbar-right">
            {currentPage === 'diary' && (
              <SaveIndicator status={saveStatus} daySave={saveTimes[selectedDate]} />
            )}
          </div>
        </header>

        <div className={`page-content${currentPage === 'trackers' ? ' page-content--wide' : ''}`}>
          <PageErrorBoundary key={currentPage}>
          <Suspense fallback={<div className="page-loading">Cargando…</div>}>
          {currentPage === 'diary' && (
            <DayView
              key={loadVersion}
              selectedDate={selectedDate}
              entry={verifiedEntry?.date === selectedDate ? verifiedEntry : currentEntry}
              saveStatus={saveStatus}
              trackers={trackers}
              reflectionPrompts={reflectionPrompts}
              onContentChange={handleContentChange}
              onSave={forceSave}
              onDateChange={handleDateChange}
              meals={meals}
              onMealsChange={handleMealsChange}
              onTrackersChange={handleTrackersChange}
            />
          )}
          {currentPage === 'search' && (
            <SearchPage getAllEntries={exportNormalized} onOpenDay={handleSelectDate} />
          )}
          {currentPage === 'calendar' && (
            <div className="day-view">
              <Calendar
                year={y}
                month={m}
                monthData={monthData}
                onSelectDate={handleSelectDate}
                onPrevMonth={() => handleMonthNav(-1)}
                onNextMonth={() => handleMonthNav(1)}
              />
            </div>
          )}
          {currentPage === 'links' && (
            <LinksPage
              getAllEntries={exportNormalized}
              onOpenDay={handleSelectDate}
              onEditLink={handleEditLink}
            />
          )}
          {currentPage === 'gallery' && (
            <GalleryPage
              onDeletePhoto={handleDeletePhoto}
              onReplacePhoto={handleReplacePhoto}
            />
          )}
          {currentPage === 'trackers' && (
            <TrackersPage
              trackers={trackers}
              monthData={trackerMonthData}
              year={ty}
              month={tm}
              selectedDate={selectedDate}
              drinkKeywords={drinkKeywords}
              extraStopWords={extraStopWords}
              onMonthChange={handleTrackerMonthChange}
            />
          )}
          {currentPage === 'archive' && (
            <ArchivePage user={user} trackers={trackers} exportAll={exportAll} onImported={handleImported} />
          )}
          {currentPage === 'settings' && (
            <SettingsPage
              trackers={trackers}
              reflectionPrompts={reflectionPrompts}
              drinkKeywords={drinkKeywords}
              extraStopWords={extraStopWords}
              onTrackersUpdate={updateTrackers}
              onReflectionPromptsUpdate={updateReflectionPrompts}
              onDrinkKeywordsUpdate={updateDrinkKeywords}
              onExtraStopWordsUpdate={updateExtraStopWords}
            />
          )}
          </Suspense>
          </PageErrorBoundary>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { user, loading, blocked, logout } = useAuth()

  useEffect(() => {
    if (loading) return
    const el = document.getElementById('splash')
    if (el) {
      const t = setTimeout(() => {
        el.style.display = 'none'
      }, 400)
      return () => clearTimeout(t)
    }
  }, [loading])

  if (loading) return null

  if (blocked) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>A diario</h1>
          <p className="login-error">Esta cuenta no está autorizada.</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  return <AppShell user={user} logout={logout} />
}
