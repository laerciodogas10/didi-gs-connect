import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useOpenOrderCount } from '../../hooks/useOrders'
import './NavBottom.css'

interface NavLink {
  path: string
  icon: string
  label: string
  badge?: number
}

// Boa prática: no máximo 5 botões no rodapé. Os de uso diário ficam aqui;
// o resto vai para o "Mais".
const MORE_ITEMS: NavLink[] = [
  { path: '/estoque', icon: 'fa-boxes-stacked', label: 'Estoque' },
  { path: '/estatisticas', icon: 'fa-chart-pie', label: 'Estatísticas' },
  { path: '/cadastro', icon: 'fa-user-plus', label: 'Cadastro' },
  { path: '/settings', icon: 'fa-gear', label: 'Configurações' },
]

export default function NavBottom() {
  const navigate = useNavigate()
  const location = useLocation()
  const openOrders = useOpenOrderCount()
  const [isMoreOpen, setIsMoreOpen] = useState(false)

  const navItems: NavLink[] = [
    { path: '/vender', icon: 'fa-store', label: 'Vender' },
    { path: '/pedidos', icon: 'fa-motorcycle', label: 'Pedidos', badge: openOrders },
    { path: '/historico', icon: 'fa-clock-rotate-left', label: 'Histórico' },
    { path: '/fiados', icon: 'fa-hand-holding-dollar', label: 'Fiados' },
  ]

  const isMoreActive = MORE_ITEMS.some((item) => item.path === location.pathname)

  const go = (path: string) => {
    setIsMoreOpen(false)
    navigate(path)
  }

  return (
    <>
      {isMoreOpen && (
        <div className="nav-more-overlay" onClick={() => setIsMoreOpen(false)}>
          <div className="nav-more-sheet" role="menu" aria-label="Mais páginas" onClick={(e) => e.stopPropagation()}>
            <div className="nav-more-handle" />
            <div className="nav-more-grid">
              {MORE_ITEMS.map((item) => (
                <button
                  key={item.path}
                  type="button"
                  role="menuitem"
                  className={`nav-more-item ${location.pathname === item.path ? 'active' : ''}`}
                  onClick={() => go(item.path)}
                >
                  <i className={`fa-solid ${item.icon}`}></i>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <nav className="nav-bottom">
        <div className="nav-bottom-inner">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path
            return (
              <button
                key={item.path}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => go(item.path)}
                aria-label={item.label}
              >
                <i className={`fa-solid ${item.icon}`}></i>
                {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
                <span>{item.label}</span>
              </button>
            )
          })}
          <button
            className={`nav-item ${isMoreActive || isMoreOpen ? 'active' : ''}`}
            onClick={() => setIsMoreOpen((open) => !open)}
            aria-label="Mais"
            aria-expanded={isMoreOpen}
          >
            <i className="fa-solid fa-ellipsis"></i>
            <span>Mais</span>
          </button>
        </div>
      </nav>
    </>
  )
}
