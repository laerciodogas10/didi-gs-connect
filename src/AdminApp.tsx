import { Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import VenderPage from './pages/VenderPage'
import PedidosPage from './pages/PedidosPage'
import HistoricoPage from './pages/HistoricoPage'
import FiadosPage from './pages/FiadosPage'
import EstatisticasPage from './pages/EstatisticasPage'
import CadastroPage from './pages/CadastroPage'
import SettingsPage from './pages/SettingsPage'
import EstoquePage from './pages/EstoquePage'
import ProtectedRoute from './components/common/ProtectedRoute'
import Layout from './components/common/Layout'
import PWAUpdatePrompt from './components/common/PWAUpdatePrompt'

function ProtectedPages() {
  return (
    <ProtectedRoute>
      <Layout>
        <Routes>
          <Route index element={<Navigate to="/vender" replace />} />
          <Route path="vender" element={<VenderPage />} />
          <Route path="pedidos" element={<PedidosPage />} />
          <Route path="historico" element={<HistoricoPage />} />
          <Route path="fiados" element={<FiadosPage />} />
          <Route path="estatisticas" element={<EstatisticasPage />} />
          <Route path="cadastro" element={<CadastroPage />} />
          <Route path="estoque" element={<EstoquePage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Routes>
      </Layout>
    </ProtectedRoute>
  )
}

/** O app da loja (com login) */
export default function AdminApp() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/*" element={<ProtectedPages />} />
      </Routes>
      <PWAUpdatePrompt />
    </>
  )
}
