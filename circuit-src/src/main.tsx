import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@wokwi/elements/dist/esm/arduino-uno-element.js'
import '@wokwi/elements/dist/esm/led-element.js'
import App from './App'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
