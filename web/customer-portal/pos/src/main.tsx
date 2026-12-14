import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App.tsx'

document.body.classList.add('pos-kiosk', 'roomio-grid-bg')
document.documentElement.style.overflow = 'hidden'
document.body.style.overflow = 'hidden'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)