import { useState, useEffect, useCallback, useRef } from 'react'
import { useAuth } from './hooks/useAuth'
import { useJournal } from './hooks/useJournal'
import { useAutoSave } from './hooks/useAutoSave'
import { useTracker } from './hooks/useTracker'
import LoginScreen from './components/auth/LoginScreen'
import Sidebar from './components/layout/Sidebar'
import DayView from './components/journal/DayView'
import SettingsPage from './components/settings/SettingsPage'
import ArchivePage from './components/settings/ArchivePage'
import { uploadPhoto } from './lib/storage'
import { today, dateToMonth } from './utils/date'
import type { JournalEntry, EcosLink } from './types/journal'

type Page = 'diary' | 'calendar' | 'trackers' | 'archive' | 'settings'

function AppShell() {
  const { user, logout } = useAuth()
  const {
    currentMonth,
    monthData,
    loadMonth,
    saveEntry,
    getEntry,
  } = useJournal(user!)
  const { trackers, updateTrackers } = useTracker(user!)

  const [currentPage, setCurrentPage] = useState<Page>('diary')
  const [selectedDate, setSelectedDate] = useState(() => today())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [view, setView] = useState<'editor' | 'calendar'>('editor')
  const contentRef = useRef<string>('')

  const entry = getEntry(selectedDate)

  const handleSave = useCallback(async () => {
    const date = selectedDate
    const content = contentRef.current
    const existingEntry = getEntry(date)
    await saveEntry(date, {
      date,
      content,
      photos: existingEntry?.photos || [],
      ecosLinks: existingEntry?.ecosLinks || [],
      createdAt: existingEntry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
  }, [selectedDate, saveEntry, getEntry])

  const { triggerSave, forceSave, status: saveStatus } = useAutoSave({
    save: handleSave,
    delay: 2000,
  })

  const handleContentChange = useCallback(
    (content: string) => {
      contentRef.current = content
      triggerSave()
    },
    [triggerSave]
  )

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
    },
    [selectedDate, currentMonth, loadMonth, forceSave]
  )

  const handleSelectDate = useCallback(
    (date: string) => {
      forceSave()
      const newMonth = dateToMonth(date)
      if (newMonth !== currentMonth) {
        loadMonth(newMonth)
      }
      setSelectedDate(date)
      setView('editor')
    },
    [currentMonth, loadMonth, forceSave]
  )

  const handleEcosLinksChange = useCallback(
    (links: EcosLink[]) => {
      const existingEntry = getEntry(selectedDate)
      contentRef.current = contentRef.current || existingEntry?.content || ''
      saveEntry(selectedDate, {
        date: selectedDate,
        content: contentRef.current,
        photos: existingEntry?.photos || [],
        ecosLinks: links,
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    },
    [selectedDate, getEntry, saveEntry]
  )

  const handlePhotosUpload = useCallback(
    async (files: FileList) => {
      const existingEntry = getEntry(selectedDate)
      const photos = [...(existingEntry?.photos || [])]
      for (let i = 0; i < files.length; i++) {
        const url = await uploadPhoto(files[i], selectedDate, photos.length + i + 1)
        photos.push(url)
      }
      await saveEntry(selectedDate, {
        date: selectedDate,
        content: contentRef.current || '',
        photos,
        ecosLinks: existingEntry?.ecosLinks || [],
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
    },
    [selectedDate, getEntry, saveEntry]
  )

  const handleMonthNav = useCallback(
    (delta: number) => {
      const [y, m] = currentMonth.split('-').map(Number)
      const d = new Date(y, m - 1 + delta, 1)
      const newMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      loadMonth(newMonth)
    },
    [currentMonth, loadMonth]
  )

  useEffect(() => {
    loadMonth(currentMonth)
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

  const [y, m] = currentMonth.split('-').map(Number)

  const userName = user?.displayName || null
  const userPhoto = user?.photoURL || null

  const todayDate = today()
  const isToday = selectedDate === todayDate

  return (
    <div className="app-layout">
      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}
      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <Sidebar
          currentPage={currentPage}
          onNavigate={(page: string) => setCurrentPage(page as Page)}
          onClose={() => setSidebarOpen(false)}
          onLogout={logout}
          userName={userName}
          userPhoto={userPhoto}
        />
      </div>

      <div className="main-content">
        <header className="topbar">
          <button className="btn btn-icon mobile-menu-btn" onClick={() => setSidebarOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>

          {currentPage === 'diary' && (
            <div className="topbar-center">
              {!isToday && (
                <button className="btn btn-ghost btn-sm" onClick={() => handleSelectDate(todayDate)}>
                  Ir a hoy
                </button>
              )}
              <div className="topbar-view-toggle">
                <button
                  className={`btn btn-sm ${view === 'editor' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setView('editor')}
                >
                  Escribir
                </button>
                <button
                  className={`btn btn-sm ${view === 'calendar' ? 'btn-primary' : 'btn-ghost'}`}
                  onClick={() => setView('calendar')}
                >
                  Calendario
                </button>
              </div>
            </div>
          )}

          <div className="topbar-right">
            {currentPage === 'diary' && (
              <button className="btn btn-primary btn-sm" onClick={forceSave}>
                Guardar
              </button>
            )}
          </div>
        </header>

        <div className="page-content">
          {currentPage === 'diary' && (
            <DayView
              selectedDate={selectedDate}
              entry={entry}
              saveStatus={saveStatus}
              trackers={trackers}
              year={y}
              month={m}
              monthData={monthData}
              onContentChange={handleContentChange}
              onSave={forceSave}
              onPhotosUpload={handlePhotosUpload}
              onDateChange={handleDateChange}
              onEcosLinksChange={handleEcosLinksChange}
              onSelectDate={handleSelectDate}
              onPrevMonth={() => handleMonthNav(-1)}
              onNextMonth={() => handleMonthNav(1)}
              view={view}
              onViewChange={setView}
            />
          )}
          {currentPage === 'trackers' && (
            <div className="page-placeholder">
              <h3>📊 Trackers</h3>
              <p>Los trackers se muestran automáticamente al escribir en el editor.</p>
              <p>Configuralos desde Ajustes.</p>
            </div>
          )}
          {currentPage === 'archive' && (
            <ArchivePage user={user!} trackers={trackers} />
          )}
          {currentPage === 'settings' && (
            <SettingsPage
              trackers={trackers}
              onTrackersUpdate={updateTrackers}
            />
          )}
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
      </div>
    )
  }

  if (!user) {
    return <LoginScreen />
  }

  return <AppShell />
}
