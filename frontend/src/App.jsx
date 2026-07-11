/*
  App.jsx — The Router
  ====================
  This is the ROOT of your entire application.
  It does two things:
    1. Wraps everything in BrowserRouter (enables URL-based routing)
    2. Defines which component renders at which URL path

  How React Router Works:
  ───────────────────────
  BrowserRouter  → watches the browser URL for changes
  Routes         → container for all your route definitions
  Route          → maps a URL path to a component

  When the URL is "/":      → <Home /> renders
  When the URL is "/search" → <Search /> renders
  When the URL is "/history"→ <History /> renders

  Navbar always renders (it's OUTSIDE the Routes block).
  Only the page content changes.
*/

import { BrowserRouter, Routes, Route } from 'react-router-dom'

// Import our components and pages
import Navbar  from './components/Navbar'
import Home    from './pages/Home'
import Search  from './pages/Search'
import Report  from './pages/Report'
import History from './pages/History'

function App() {
  return (
    /*
      BrowserRouter must wrap EVERYTHING that needs routing.
      Think of it as the "router context" — it provides routing
      information to all nested components.
    */
    <BrowserRouter>

      {/* Navbar is OUTSIDE Routes, so it shows on every page */}
      <Navbar />

      {/*
        Routes looks at the current URL and renders the FIRST
        matching Route. Only one Route renders at a time.
      */}
      <Routes>

        {/* path="/" → Home page (exact match because of how Routes works) */}
        <Route path="/" element={<Home />} />

        {/* path="/search" → Search page */}
        <Route path="/search"  element={<Search />} />

        {/* path="/report" → Report page (receives papers via router state) */}
        <Route path="/report"  element={<Report />} />

        {/* path="/history" → History page */}
        <Route path="/history" element={<History />} />

        {/*
          Catch-all route: "*" matches anything not matched above.
          Useful for 404 pages. We'll add a proper one later.
        */}
        <Route path="*" element={
          <main className="page">
            <div className="container" style={{ textAlign: 'center' }}>
              <h1 style={{ fontSize: '4rem', marginBottom: '1rem' }}>404</h1>
              <p>Page not found. <a href="/">Go home →</a></p>
            </div>
          </main>
        } />

      </Routes>

    </BrowserRouter>
  )
}

export default App
