interface SidebarProps {
  currentPage: string
  onNavigate: (page: string) => void
  onClose: () => void
  onLogout: () => void
  userName: string | null
  userPhoto: string | null
  open: boolean
}

const navItems = [
  { id: 'diary', label: 'Hoy', icon: '✍️' },
  { id: 'search', label: 'Buscar', icon: '🔍' },
  { id: 'links', label: 'Enlaces', icon: '🔗' },
  { id: 'gallery', label: 'Fotos', icon: '📷' },
  { id: 'calendar', label: 'Calendario', icon: '📅' },
  { id: 'trackers', label: 'Hábitos', icon: '📊' },
  { id: 'archive', label: 'Archivo', icon: '📦' },
  { id: 'settings', label: 'Configuración', icon: '⚙️' },
]

export default function Sidebar({
  currentPage,
  onNavigate,
  onClose,
  onLogout,
  userName,
  userPhoto,
  open,
}: SidebarProps) {
  return (
    <div className={`sidebar${open ? ' open' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <img src="/adiario-splash.webp" alt="A diario" className="sidebar-logo-img" />
          <span className="sidebar-title">A diario</span>
        </div>
        <button className="sidebar-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`sidebar-link ${currentPage === item.id ? 'active' : ''}`}
            onClick={() => {
              onNavigate(item.id)
              onClose()
            }}
          >
            <span className="sidebar-link-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <div className="sidebar-user">
          {userPhoto && <img src={userPhoto} alt="" className="sidebar-avatar" />}
          <span className="sidebar-name">{userName || 'Usuario'}</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={onLogout}>
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
