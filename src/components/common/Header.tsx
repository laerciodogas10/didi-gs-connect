import { useNavigate } from 'react-router-dom'
import { useOffline } from '../../hooks/useOffline'
import { useAuth, useLogout } from '../../hooks/useAuth'
import './Header.css'

export default function Header() {
  const navigate = useNavigate()
  const { pendingCount, syncNow } = useOffline()
  const { user } = useAuth()
  const logout = useLogout()

  return (
    <header className="header">
      <div className="header-inner">
        <button className="header-menu-btn" onClick={() => navigate('/vender')} aria-label="Menu">
          <i className="fa-solid fa-droplet"></i>
        </button>
        <div className="header-center">
          <img className="header-logo" src="/logo.png" alt="Didi Gás" />
        </div>
        <div className="header-right">
          {pendingCount > 0 && (
            <button
              className="btn-icon-header"
              onClick={syncNow}
              title={`${pendingCount} pendências para sincronizar`}
              aria-label={`${pendingCount} pendências para sincronizar`}
            >
              <i className="fa-solid fa-cloud-arrow-up"></i>
              <span className="pending-indicator">{pendingCount}</span>
            </button>
          )}
          <button
            className="btn-icon-header btn-user"
            onClick={() => navigate('/settings')}
            title="Configurações"
            aria-label="Configurações"
          >
            <i className="fa-solid fa-gear"></i>
          </button>
          {user && (
            <button className="btn-icon-header" onClick={logout} title="Sair" aria-label="Sair">
              <i className="fa-solid fa-sign-out-alt"></i>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
