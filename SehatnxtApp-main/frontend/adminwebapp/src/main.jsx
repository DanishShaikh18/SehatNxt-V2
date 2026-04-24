import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { GlobalDataProvider } from './context/GlobalDataContext.jsx'

/* StrictMode double-mounts effects in dev and can overlap admin API calls (list flicker). */
ReactDOM.createRoot(document.getElementById('root')).render(
  <GlobalDataProvider>
    <App />
  </GlobalDataProvider>,
)
