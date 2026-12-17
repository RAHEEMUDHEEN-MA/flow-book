import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './styles/tokens.css'
import './components/ui/ui.css'
import './styles.css'

// iPhone Safari shows a pressed state only when something listens for touches.
document.addEventListener('touchstart', () => undefined, { passive: true })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
