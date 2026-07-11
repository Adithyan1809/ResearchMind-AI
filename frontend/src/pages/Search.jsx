/*
  Search.jsx — Live Research Search Page
  ========================================
  This is the most educational file in Phase 2.

  New concepts here:
  ──────────────────
  1. useEffect  — run code after the component renders (e.g., fetch data)
  2. async/await inside useEffect — how to handle Promises in React
  3. Three-state UI pattern: loading → results (or error)
  4. useState for multiple pieces of state
  5. Conditional rendering — show different UI based on state
  6. Derived state — computing values from existing state (don't store in useState)
*/

import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { searchAll } from '../services/api'
import './Search.css'

/*
  PaperCard — a sub-component just for rendering one paper.

  Why a sub-component (not inline in Search)?
    - It's reusable — we might show PaperCard in History too
    - Keeps Search.jsx clean and readable
    - Each component has ONE clear responsibility
*/
function PaperCard({ paper }) {
  return (
    <article className="paper-card" id={`paper-${paper.id}`}>

      <div className="paper-card__header">
        <h3 className="paper-card__title">
          {/* If there's an arXiv ID, link to the paper on arxiv.org */}
          {paper.arxivId ? (
            <a
              href={`https://arxiv.org/abs/${paper.arxivId}`}
              target="_blank"      /* Open in new tab */
              rel="noopener noreferrer"  /* Security: prevents the new tab from accessing window.opener */
            >
              {paper.title}
            </a>
          ) : (
            paper.title
          )}
        </h3>

        <div className="paper-card__badges">
          <span className={`badge ${paper.source === 'arXiv' ? 'badge-green' : 'badge-purple'}`}>
            {paper.source}
          </span>
        </div>
      </div>

      {/* Authors — show up to 3, then "et al." (Latin for "and others") */}
      <p className="paper-card__authors">
        <span>
          {paper.authors.slice(0, 3).join(', ')}
          {paper.authors.length > 3 ? ' et al.' : ''}
        </span>
      </p>

      {/* Abstract — CSS clamps this to 3 lines with CSS */}
      <p className="paper-card__abstract">
        {paper.abstract}
      </p>

      <div className="paper-card__footer">
        <div className="paper-card__stats">
          {paper.year && (
            <span className="paper-card__stat">📅 {paper.year}</span>
          )}
          {paper.citations !== null && (
            <span className="paper-card__stat">
              📊 {paper.citations.toLocaleString()} citations
              {/* toLocaleString() formats numbers: 1000 → "1,000" */}
            </span>
          )}
        </div>

        <div className="paper-card__actions">
          {paper.pdfUrl && (
            <a href={paper.pdfUrl} target="_blank" rel="noopener noreferrer">
              📄 PDF
            </a>
          )}
          {paper.arxivId && (
            <a href={`https://arxiv.org/abs/${paper.arxivId}`} target="_blank" rel="noopener noreferrer">
              🔗 arXiv
            </a>
          )}
        </div>
      </div>

    </article>
  )
}


/*
  The main Search page component
*/
function Search() {
  /*
    Reading the query from the URL (same as Phase 1)
    e.g. /search?q=transformer+architecture → query = "transformer architecture"
  */
  const location = useLocation()
  const navigate = useNavigate()
  const params = new URLSearchParams(location.search)
  const query = params.get('q') || ''

  /*
    STATE — React's memory for this component.
    We need 4 pieces of state:

    inputValue  — what's currently typed in the search box
                  (separate from `query` so user can type a new query
                   without immediately navigating away)

    papers      — the list of papers we fetched

    loading     — true while we're waiting for the API response
                  (drives the loading spinner)

    error       — null if no error, string message if something went wrong
  */
  const [inputValue, setInputValue] = useState(query)
  const [papers, setPapers]         = useState([])
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState(null)
  const [activeSource, setActiveSource] = useState('All')

  /*
    useEffect — "do something AFTER the component renders"
    ────────────────────────────────────────────────────────
    The second argument [] is the "dependency array".
    React watches this array. If any value changes, the effect re-runs.

    useEffect(() => { ... }, [query])
       → runs when the component first appears (mounts)
       → re-runs every time `query` changes

    This is perfect for our use case: when the URL query changes
    (e.g., user searches again from Home), we automatically re-fetch.

    IMPORTANT: you can't make the useEffect callback itself async.
    Instead, we define an async function inside it and call it.
  */
  useEffect(() => {
    // Don't fetch if there's nothing to search
    if (!query.trim()) return

    // Keep the input in sync with the URL query
    setInputValue(query)

    async function fetchPapers() {
      setLoading(true)  // Show spinner
      setError(null)    // Clear any previous error
      setPapers([])     // Clear previous results

      try {
        /*
          searchAll() is defined in services/api.js
          It returns: { papers: [...], errors: { ... } }
          We await it — pausing here until the data arrives.
        */
        const result = await searchAll(query)
        setPapers(result.papers)

        // If one source failed but others succeeded, show a soft warning
        const failedSources = Object.entries(result.errors)
          .filter(([, err]) => err !== null)
          .map(([source, err]) => ({ source, err }))

        if (failedSources.length > 0 && result.papers.length === 0) {
          // Detect 429 specifically — give a more helpful message
          const isRateLimited = failedSources.some(({ err }) =>
            err && err.includes('429')
          )
          if (isRateLimited) {
            setError('Rate limited (429) — the API received too many requests. Wait 30 seconds and try again, or try a different query.')
          } else {
            setError(`Could not reach: ${failedSources.map(s => s.source).join(', ')}. Try again later.`)
          }
        }

      } catch (err) {
        /*
          This catch handles truly unexpected errors (network down, etc.)
          The error from our safeFetch() helper lands here.
        */
        setError(err.message || 'Something went wrong. Please try again.')
      } finally {
        /*
          finally always runs — whether we succeeded or failed.
          Perfect place to stop the loading spinner.
        */
        setLoading(false)
      }
    }

    fetchPapers()
  }, [query])  // ← re-run this effect when `query` changes

  /*
    Handle the in-page search bar (user can search again without going home)
  */
  function handleSearch() {
    const trimmed = inputValue.trim()
    if (!trimmed || trimmed === query) return

    const newParams = new URLSearchParams({ q: trimmed })
    navigate(`/search?${newParams.toString()}`)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') handleSearch()
  }

  /*
    Navigate to /report, passing papers + query as router STATE.
    Router state is a way to send data between pages without
    putting it in the URL. The Report page reads it with useLocation().state

    Why not URL params? Paper abstracts are hundreds of characters each.
    13 papers × 300 chars = ~4000 chars in the URL — browsers have limits
    (~2000 chars) and it looks terrible. Router state has no such limit.
  */
  function handleGenerateReport() {
    navigate('/report', {
      state: { query, papers }
    })
  }

  /*
    DERIVED STATE — don't put this in useState!
    We compute filtered papers from existing state.
    If we stored it in useState, we'd have to keep it in sync manually.
    Computing on-the-fly is simpler and always correct.
  */
  const s2Papers    = papers.filter((p) => p.source === 'Semantic Scholar')
  const arxivPapers = papers.filter((p) => p.source === 'arXiv')
  const displayedPapers =
    activeSource === 'All'             ? papers :
    activeSource === 'Semantic Scholar' ? s2Papers :
    arxivPapers

  /*
    CONDITIONAL RENDERING — show different UI based on state.
    React's power: your JSX is just JavaScript, so you can use
    if/else, ternary operators, and && to control what renders.
  */
  return (
    <main className="page">
      <div className="container">

        {/* ── Header ── */}
        <div className="search-header">
          <span className="badge badge-purple">🔍 Research Query</span>
          <h1 className="search-header__query">{query || 'Search Research Papers'}</h1>
          {!loading && papers.length > 0 && (
            <p className="search-header__meta">
              Found {papers.length} papers from {s2Papers.length > 0 ? 'Semantic Scholar' : ''}{s2Papers.length > 0 && arxivPapers.length > 0 ? ' & ' : ''}{arxivPapers.length > 0 ? 'arXiv' : ''}
            </p>
          )}
        </div>

        {/* ── In-page search bar ── */}
        <div className="search-bar">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              id="search-page-input"
              className="input"
              type="text"
              placeholder="Refine your search..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>
          <button
            id="search-page-btn"
            className="btn btn-primary"
            onClick={handleSearch}
            disabled={loading}
          >
            Search
          </button>
        </div>

        {/* ── Loading state ── */}
        {loading && (
          <div className="loading-state">
            <div className="loading-spinner" />
            <p>Searching academic databases…</p>
          </div>
        )}

        {/* ── Error state ── */}
        {!loading && error && (
          <div className="error-state">
            <h3>⚠️ Search Error</h3>
            <p>{error}</p>
          </div>
        )}

        {/* ── Results ── */}
        {!loading && papers.length > 0 && (
          <>
            {/* ✨ Generate Report action bar — prominent, above results */}
            <div className="generate-report-bar">
              <div className="generate-report-bar__left">
                <span style={{ fontSize: '1.25rem' }}>🤖</span>
                <div>
                  <strong>{papers.length} papers ready</strong>
                  <p style={{ margin: 0, fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                    Let Gemini AI read and synthesize these into a structured report
                  </p>
                </div>
              </div>
              <button
                id="generate-report-btn"
                className="btn btn-primary"
                onClick={handleGenerateReport}
              >
                🚀 Generate Report
              </button>
            </div>

            {/* Source filter tabs */}
            <div className="source-tabs">
              {[
                { label: 'All',              count: papers.length },
                { label: 'Semantic Scholar', count: s2Papers.length },
                { label: 'arXiv',            count: arxivPapers.length },
              ].map(({ label, count }) => (
                <button
                  key={label}
                  className={`source-tab ${activeSource === label ? 'active' : ''}`}
                  onClick={() => setActiveSource(label)}
                >
                  {label}
                  <span className="source-tab__count">{count}</span>
                </button>
              ))}
            </div>

            <p className="results-meta">Showing {displayedPapers.length} results</p>

            {/* Paper cards */}
            <div className="results-list">
              {displayedPapers.map((paper) => (
                <PaperCard key={paper.id} paper={paper} />
              ))}
            </div>
          </>
        )}

        {/* ── Empty state (searched but got nothing) ── */}
        {!loading && !error && query && papers.length === 0 && (
          <div className="empty-state">
            <span>🔭</span>
            <p>No papers found for &quot;{query}&quot;. Try different keywords.</p>
          </div>
        )}

      </div>
    </main>
  )
}

export default Search
