interface SidebarProps {
  currentPage: string
  onNavigate: (page: string) => void
  onClose: () => void
  onLogout: () => void
  userName: string | null
  userPhoto: string | null
}

const navItems = [
  { id: 'diary', label: 'Escribir', icon: '✍️' },
  { id: 'calendar', label: 'Calendario', icon: '📅' },
  { id: 'trackers', label: 'Trackers', icon: '📊' },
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
}: SidebarProps) {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <svg width="28" height="28" viewBox="0 0 100 100" fill="none">
            <rect width="100" height="100" rx="20" fill="#e94560" />
            <path d="M25 30h50v40H25z" fill="none" stroke="#fff" strokeWidth="4" rx="2" />
            <line x1="35" y1="45" x2="65" y2="45" stroke="#fff" strokeWidth="2.5" />
            <line x1="35" y1="55" x2="55" y2="55" stroke="#fff" strokeWidth="2.5" />
          </svg>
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
