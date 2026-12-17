import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/global.css'
import App from './App.tsx'
import { installWebKitZoomGuard } from './webkitZoomGuard.ts'

installWebKitZoomGuard()

document.body.classList.add('pos-kiosk')
document.documentElement.style.overflow = 'hidden'
document.body.style.overflow = 'hidden'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)