import { useLocation, useNavigate } from 'react-router-dom'
import { useOpenOrderCount } from '../../hooks/useOrders'
import './NavBottom.css'

export default function NavBottom() {
  const navigate = useNavigate()
  const location = useLocation()
  const openOrders = useOpenOrderCount()

  const navItems: Array<{ path: string; icon: string; label: string; badge?: number }> = [
    { path: '/vender', icon: 'fa-store', label: 'Vender' },
    { path: '/pedidos', icon: 'fa-motorcycle', label: 'Pedidos', badge: openOrders },
    { path: '/historico', icon: 'fa-clock-rotate-left', label: 'Histórico' },
    { path: '/fiados', icon: 'fa-hand-holding-dollar', label: 'Fiados' },
    { path: '/estatisticas', icon: 'fa-chart-pie', label: 'Estatísticas' },
    { path: '/cadastro', icon: 'fa-user-plus', label: 'Cadastro' },
  ]

  return (
    <nav className="nav-bottom">
      <div className="nav-bottom-inner">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path
          return (
            <button
              key={item.path}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
              aria-label={item.label}
            >
              <i className={`fa-solid ${item.icon}`}></i>
              {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
