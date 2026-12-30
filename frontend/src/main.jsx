import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import AuthGate from './components/AuthGate.jsx'
import { rotas } from './rotas/rotas.jsx'
import { acordarServidor } from './services/apiClient'

// Fora do React: roda uma vez só, mesmo com o StrictMode duplicando efeitos
acordarServidor()

const roteador = createBrowserRouter(rotas)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthGate>
      <RouterProvider router={roteador} />
    </AuthGate>
  </StrictMode>,
)
