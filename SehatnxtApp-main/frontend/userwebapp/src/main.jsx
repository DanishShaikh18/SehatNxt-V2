import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster } from 'sonner'
import './index.css'
import App from './App.jsx'
import { GlobalDataProvider } from './context/GlobalDataContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GlobalDataProvider>
      <App />
      <Toaster richColors position="top-center" />
    </GlobalDataProvider>
  </StrictMode>,
)
