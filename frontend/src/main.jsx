/*
  main.jsx — Entry Point
  =======================
  WHY we removed StrictMode:
  ───────────────────────────
  React's StrictMode is a development tool that intentionally runs every
  useEffect TWICE to help detect bugs like missing cleanup functions.

  This is useful in general, but it's a problem for us right now because:
    - Each search → useEffect fires → 2 API calls (StrictMode double-fires)
    - 2 API calls × 2 sources = 4 near-simultaneous requests
    - Free APIs rate-limit at ~1 req/sec → instant 429

  We'll re-enable StrictMode in Phase 6 once our backend handles API calls
  (the backend won't be affected by this React dev behavior).

  Note: StrictMode ONLY affects development — it has ZERO effect in production.
  So removing it doesn't change how the final app behaves for users.
*/

import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)
