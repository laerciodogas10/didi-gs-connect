import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import PedidoPublicoPage from './pages/PedidoPublicoPage'

// O link de pedidos (/pedido) é aberto por clientes: ele não carrega o app,
// o Firebase nem o service worker. O resto só é baixado por quem usa o app.
const AdminApp = lazy(() => import('./AdminApp'))

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/pedido" element={<PedidoPublicoPage />} />
        <Route
          path="/*"
          element={
            <Suspense fallback={null}>
              <AdminApp />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
