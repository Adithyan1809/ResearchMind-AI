/*
  Report.jsx — AI Research Report Page
  ======================================
  This page receives papers from the Search page, sends them to Gemini,
  and streams the generated report word-by-word in real time.

  New concepts in this file:
  ──────────────────────────
  1. useLocation state  — passing data between pages via React Router
  2. Async generator consumption — reading streamed data with "for await"
  3. Streaming UI pattern — appending to state as chunks arrive
  4. useRef — accessing a DOM element directly (for scroll-to-bottom)
  5. Copy to clipboard API — browser's built-in clipboard access
  6. react-markdown — renders markdown strings as proper HTML
*/

import { useState, useRef } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { generateReport, estimateTokens } from '../services/gemini'
import './Report.css'

function Report() {
  /*
    useLocation().state — data passed via navigate('/report', { state: {...} })
    This is React Router's way of passing data between pages without
    putting it in the URL (which has size limits and exposes data).

    The Search page will call: navigate('/report', { state: { query, papers } })
    We read it back here with: location.state
  */
  const location = useLocation()
  const navigate = useNavigate()

  const { query, papers } = location.state || {}

  /*
    State for this page:
    ─────────────────────
    reportText  — the AI's response, built up chunk by chunk
    isGenerating — true while the AI is still writing
    isDone       — true when generation is complete
    error        — any error that occurred
    copied       — whether the copy button was just clicked
  */
  const [reportText, setReportText]     = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isDone, setIsDone]             = useState(false)
  const [error, setError]               = useState(null)
  const [copied, setCopied]             = useState(false)

  /*
    useRef — gets a direct reference to a DOM element.
    We use it to auto-scroll to the bottom as new text arrives.

    Unlike useState, changing a ref does NOT re-render the component.
    Refs are for: DOM access, storing values that shouldn't trigger re-renders.
  */
  const reportEndRef = useRef(null)

  /* ─── Start generating the report ── */
  async function handleGenerate() {
    setIsGenerating(true)
    setReportText('')
    setError(null)
    setIsDone(false)

    try {
      /*
        generateReport() is an async generator (note the function* in gemini.js).
        We consume it with "for await...of" — this loop runs once per chunk,
        as each chunk arrives from Gemini's streaming API.

        Each iteration:
          chunk = "The " → setReportText("The ")
          chunk = "main " → setReportText("The main ")
          chunk = "finding" → setReportText("The main finding")
          ...until done

        This is what makes text appear word-by-word like ChatGPT.
      */
      for await (const chunk of generateReport(query, papers)) {
        setReportText((prev) => prev + chunk)

        /*
          Scroll to the bottom of the report as new text arrives.
          scrollIntoView is a browser DOM API.
          We use the ref to find the element without querySelector.
        */
        reportEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }

      setIsDone(true)

    } catch (err) {
      setError(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  /* ─── Copy report to clipboard ── */
  async function handleCopy() {
    try {
      /*
        navigator.clipboard is the modern browser clipboard API.
        It's async because clipboard access requires user permission (granted automatically
        when the user clicks — browsers don't allow clipboard access without a user gesture).
      */
      await navigator.clipboard.writeText(reportText)
      setCopied(true)
      // Reset "Copied!" back to "Copy" after 2 seconds
      setTimeout(() => setCopied(false), 2000)
    } catch {
      alert('Could not copy to clipboard. Try selecting and copying manually.')
    }
  }

  /* ─── Guard: no papers available ── */
  if (!papers || papers.length === 0) {
    return (
      <main className="page">
        <div className="container report-page">
          <div className="report-no-papers">
            <span>🔭</span>
            <h2>No papers to analyze</h2>
            <p>Search for a topic first, then click &quot;Generate Report&quot;.</p>
            <br />
            <Link to="/" className="btn btn-primary">← Go Home</Link>
          </div>
        </div>
      </main>
    )
  }

  const tokenEstimate = estimateTokens(papers)

  return (
    <main className="page">
      <div className="container report-page">

        {/* ── Header ── */}
        <div className="report-header">
          <div className="report-header__eyebrow">
            <span className="badge badge-purple">🤖 AI Research Report</span>
            {isDone && <span className="badge badge-green">✓ Complete</span>}
          </div>

          <h1 className="report-header__title">{query}</h1>

          <div className="report-header__meta">
            <span>📄 {papers.length} papers analyzed</span>
            <span>🧠 ~{tokenEstimate.toLocaleString()} tokens</span>
            <span>⚡ Gemini 3.5 Flash</span>
          </div>
        </div>

        {/* ── Pre-generation state: show generate button ── */}
        {!isGenerating && !reportText && !error && (
          <div className="report-generate">
            <div className="report-generate__icon">🧠</div>
            <h2>Ready to analyze {papers.length} papers</h2>
            <p>
              Gemini will read all the abstracts, identify themes and patterns,
              and write a structured research report with citations.
            </p>
            <span className="token-estimate">
              Estimated input: ~{tokenEstimate.toLocaleString()} tokens
              (free tier: 1,000,000/day)
            </span>
            <button
              id="generate-report-btn"
              className="btn btn-primary"
              onClick={handleGenerate}
            >
              🚀 Generate Report
            </button>
          </div>
        )}

        {/* ── Error state ── */}
        {error && (
          <div className="report-error">
            <h3>⚠️ Generation Failed</h3>
            <p>{error}</p>
            <br />
            <button className="btn btn-ghost" onClick={handleGenerate}>
              Try Again
            </button>
          </div>
        )}

        {/* ── Generating indicator ── */}
        {isGenerating && (
          <div className="report-generating">
            <div className="dot-pulse">
              <span /><span /><span />
            </div>
            Gemini is reading {papers.length} papers and writing your report…
          </div>
        )}

        {/* ── The Report itself ── */}
        {reportText && (
          <>
            {/*
              ReactMarkdown converts markdown text (like "## Heading", "**bold**")
              into real HTML elements (<h2>, <strong>).
              Without it, the raw markdown symbols would show as plain text.

              The "streaming" class adds the blinking cursor animation
              while text is still being generated.
            */}
            <div className={`report-content ${isGenerating ? 'streaming' : ''}`}>
              <ReactMarkdown>{reportText}</ReactMarkdown>
            </div>

            {/* Invisible element at the bottom — we scroll to this */}
            <div ref={reportEndRef} />

            {/* ── Actions (show only when done) ── */}
            {isDone && (
              <div className="report-actions">
                <button
                  id="copy-report-btn"
                  className="btn btn-ghost"
                  onClick={handleCopy}
                >
                  {copied ? '✓ Copied!' : '📋 Copy Markdown'}
                </button>

                <button
                  className="btn btn-ghost"
                  onClick={() => navigate(-1)}
                >
                  ← Back to Papers
                </button>

                <button
                  className="btn btn-primary"
                  onClick={handleGenerate}
                >
                  🔄 Regenerate
                </button>
              </div>
            )}
          </>
        )}

      </div>
    </main>
  )
}

export default Report
