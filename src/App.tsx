import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import type { User } from 'firebase/auth'
import { useAuth } from './hooks/useAuth'
import { useJournal } from './hooks/useJournal'
import { useAutoSave } from './hooks/useAutoSave'
import { useTracker } from './hooks/useTracker'
import LoginScreen from './components/auth/LoginScreen'
import Sidebar from './components/layout/Sidebar'
import DayView from './components/journal/DayView'
import Calendar from './components/journal/Calendar'
const SettingsPage = lazy(() => import('./components/settings/SettingsPage'))
const ArchivePage = lazy(() => import('./components/settings/ArchivePage'))
const TrackersPage = lazy(() => import('./components/trackers/TrackersPage'))
const LinksPage = lazy(() => import('./components/journal/LinksPage'))
const GalleryPage = lazy(() => import('./components/gallery/GalleryPage'))
const SearchPage = lazy(() => import('./components/search/SearchPage'))
import SaveIndicator from './components/common/SaveIndicator'
import { today, dateToMonth } from './utils/date'
import { getMonthEntry } from './services/journalService'
import { saveDraft, getDraft, clearExpiredDrafts, clearDraftIfNotNewer } from './services/draftService'
import { shouldUseDraft } from './utils/draftPick'
import { userKey } from './lib/auth'
import { replaceAnchor, removeImage, replaceImageSrc, storagePathFromUrl } from './lib/htmlEdit'
import { uploadPhoto, deletePhoto } from './lib/storage'
import type { JournalEntry, EcosLink, MonthData } from './types/journal'

type Page = 'diary' | 'search' | 'links' | 'gallery' | 'calendar' | 'trackers' | 'archive' | 'settings'

function AppShell({ user, logout }: { user: User; logout: () => Promise<void> }) {
  const {
    currentMonth,
    monthData,
    loadMonth,
    saveEntry,
    getEntry,
    exportAll,
  } = useJournal(user)
  const { trackers, ecosEnabled, reflectionPrompts, drinkKeywords, extraStopWords, updateTrackers, toggleEcos, updateReflectionPrompts, updateDrinkKeywords, updateExtraStopWords } = useTracker(user)

  const [currentPage, setCurrentPage] = useState<Page>('diary')
  const [selectedDate, setSelectedDate] = useState(() => today())
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 768)
  const contentRef = useRef<string>('')
  const dirtyRef = useRef(false)
  const emptyConfirmedRef = useRef<Record<string, boolean>>({})
  const [verifiedEntry, setVerifiedEntry] = useState<JournalEntry | null>(null)
  const [meals, setMeals] = useState<{ breakfast?: string; lunch?: string; dinner?: string; merienda?: string }>({})
  const [trackerMonth, setTrackerMonth] = useState(() => currentMonth)
  const [trackerMonthData, setTrackerMonthData] = useState<MonthData | null>(null)
  const [saveTimes, setSaveTimes] = useState<Record<string, { serverAt?: number; localAt?: number }>>({})

  const entry = getEntry(selectedDate)

  // Reintentos de guardados fallidos: si una escritura no llega al server
  // (p. ej. race de auth al arrancar, offline), se reintenta con backoff
  // hasta que cae, y de nuevo al reconectar o volver a foco.
  const retryRef = useRef(new Map<string, { entry: JournalEntry; attempt: number; timer: ReturnType<typeof setTimeout> }>())

  const recordSave = useCallback(
    async (date: string, entry: JournalEntry): Promise<boolean> => {
      const startedAt = Date.now()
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
    const existingEntry = verifiedEntry || getEntry(date)

    if (!dirtyRef.current) {
      // Sin edición local: jamás pisar el día con lo que haya en contentRef
      // (puede estar vacío si el load no terminó o la caché del mes está vieja).
      return true
    }

    if (!content) {
      const hasServerContent =
        !!existingEntry?.content ||
        !!(existingEntry?.meals && (existingEntry.meals.breakfast || existingEntry.meals.lunch || existingEntry.meals.dinner || existingEntry.meals.merienda)) ||
        (existingEntry?.ecosLinks?.length ?? 0) > 0
      if (hasServerContent && !emptyConfirmedRef.current[date]) {
        const ok = window.confirm(
          'Este día ya tiene contenido guardado. ¿Vaciar el día?'
        )
        if (!ok) return true
        emptyConfirmedRef.current[date] = true
      }
    }

    await saveDraft(date, { content, meals })
    return recordSave(date, {
      date,
      content,
      photos: existingEntry?.photos || [],
      ecosLinks: existingEntry?.ecosLinks || [],
      createdAt: existingEntry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      meals: meals.breakfast || meals.lunch || meals.dinner || meals.merienda ? meals : {},
      ignoredTrackers: existingEntry?.ignoredTrackers || [],
    })
  }, [selectedDate, recordSave, getEntry, meals, verifiedEntry])

  const { triggerSave, forceSave, status: saveStatus } = useAutoSave({
    save: handleSave,
    delay: 4000,
  })

  const handleContentChange = useCallback(
    (content: string) => {
      contentRef.current = content
      dirtyRef.current = true
      triggerSave()
    },
    [triggerSave]
  )

  const loadDateContent = useCallback(async (date: string) => {
    dirtyRef.current = false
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
    setVerifiedEntry(e)
    if (!dirtyRef.current) {
      contentRef.current = e?.content || ''
      setMeals(e?.meals || {})
    }
    const draft = await getDraft(date)
    if (draft && shouldUseDraft(e, draft) && !dirtyRef.current) {
      // Borrador local más nuevo que el servidor (no se llegó a subir):
      // se muestra y se vuelve a subir.
      contentRef.current = draft.content
      setMeals(draft.meals)
      const restored: JournalEntry = {
        date,
        content: draft.content,
        photos: e?.photos || [],
        ecosLinks: e?.ecosLinks || [],
        createdAt: e?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: draft.meals && (draft.meals.breakfast || draft.meals.lunch || draft.meals.dinner || draft.meals.merienda) ? draft.meals : (e?.meals || {}),
        ignoredTrackers: e?.ignoredTrackers || [],
      }
      setVerifiedEntry(restored)
      // Subirlo ya, con la fecha explícita (no depende del día seleccionado)
      recordSave(date, restored)
    }
  }, [getEntry, user, recordSave])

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

  const handleEcosLinksChange = useCallback(
    (links: EcosLink[]) => {
      const existingEntry = getEntry(selectedDate)
      contentRef.current = contentRef.current || existingEntry?.content || ''
      dirtyRef.current = true
      recordSave(selectedDate, {
        date: selectedDate,
        content: contentRef.current,
        photos: existingEntry?.photos || [],
        ecosLinks: links,
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: meals.breakfast || meals.lunch || meals.dinner || meals.merienda ? meals : {},
        ignoredTrackers: existingEntry?.ignoredTrackers || [],
      })
    },
    [selectedDate, getEntry, recordSave, meals]
  )

  const handleMealsChange = useCallback(
    (m: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }) => {
      setMeals(m)
      const existingEntry = getEntry(selectedDate)
      contentRef.current = contentRef.current || existingEntry?.content || ''
      dirtyRef.current = true
      recordSave(selectedDate, {
        date: selectedDate,
        content: contentRef.current,
        photos: existingEntry?.photos || [],
        ecosLinks: existingEntry?.ecosLinks || [],
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: m.breakfast || m.lunch || m.dinner || m.merienda ? m : {},
        ignoredTrackers: existingEntry?.ignoredTrackers || [],
      })
    },
    [selectedDate, getEntry, recordSave]
  )

  const handleTrackersChange = useCallback(
    async (ignored: string[]) => {
      let existingEntry = getEntry(selectedDate)
      if (!existingEntry) {
        const [yy, mm] = selectedDate.split('-')
        try {
          const data = await getMonthEntry(userKey(user), yy, mm)
          existingEntry = data?.[String(Number(mm))]?.[selectedDate] || null
        } catch {
          existingEntry = null
        }
      }
      contentRef.current = contentRef.current || existingEntry?.content || ''
      dirtyRef.current = true
      const entry: JournalEntry = {
        date: selectedDate,
        content: contentRef.current,
        photos: existingEntry?.photos || [],
        ecosLinks: existingEntry?.ecosLinks || [],
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: existingEntry?.meals,
        ignoredTrackers: ignored,
      }
      setVerifiedEntry(entry)
      return recordSave(selectedDate, entry)
    },
    [selectedDate, getEntry, recordSave, user]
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
      const newContent = updater(existing.content || '')
      if (newContent === existing.content) return true
      return recordSave(date, {
        date,
        content: newContent,
        photos: existing.photos || [],
        ecosLinks: existing.ecosLinks || [],
        createdAt: existing.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        meals: existing.meals || {},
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
  }, [])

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
        onNavigate={(page: string) => { setCurrentPage(page as Page); setSidebarOpen(false) }}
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
          <Suspense fallback={<div className="page-loading">Cargando…</div>}>
          {currentPage === 'diary' && (
            <DayView
              selectedDate={selectedDate}
              entry={verifiedEntry || currentEntry}
              saveStatus={saveStatus}
              trackers={trackers}
              ecosEnabled={ecosEnabled}
              reflectionPrompts={reflectionPrompts}
              onContentChange={handleContentChange}
              onSave={forceSave}
              onDateChange={handleDateChange}
              onEcosLinksChange={handleEcosLinksChange}
              meals={meals}
              onMealsChange={handleMealsChange}
              onTrackersChange={handleTrackersChange}
            />
          )}
          {currentPage === 'search' && (
            <SearchPage getAllEntries={exportAll} onOpenDay={handleSelectDate} />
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
              getAllEntries={exportAll}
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
            <ArchivePage user={user} trackers={trackers} exportAll={exportAll} />
          )}
          {currentPage === 'settings' && (
            <SettingsPage
              trackers={trackers}
              ecosEnabled={ecosEnabled}
              reflectionPrompts={reflectionPrompts}
              drinkKeywords={drinkKeywords}
              extraStopWords={extraStopWords}
              onTrackersUpdate={updateTrackers}
              onEcosToggle={toggleEcos}
              onReflectionPromptsUpdate={updateReflectionPrompts}
              onDrinkKeywordsUpdate={updateDrinkKeywords}
              onExtraStopWordsUpdate={updateExtraStopWords}
            />
          )}
          </Suspense>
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
