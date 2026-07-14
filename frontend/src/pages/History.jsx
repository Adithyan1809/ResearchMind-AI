/* History.jsx — Research History Page (Phase 6 — Live Data) */

import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { fetchHistory, deleteReport } from '../services/api'
import './History.css'

function History() {
  const [reports, setReports]   = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState(null)
  const [expanded, setExpanded] = useState(null) // ID of the open report

  /* ─── Fetch reports on mount ── */
  useEffect(() => {
    async function load() {
      try {
        const data = await fetchHistory()
        setReports(data.reports || [])
      } catch (err) {
        setError('Could not load history: ' + err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  /* ─── Delete a report ── */
  async function handleDelete(id, e) {
    e.stopPropagation() // Don't toggle expand
    if (!window.confirm('Delete this report?')) return
    try {
      await deleteReport(id)
      setReports(prev => prev.filter(r => r.id !== id))
      if (expanded === id) setExpanded(null)
    } catch (err) {
      alert('Could not delete: ' + err.message)
    }
  }

  /* ─── Format date ── */
  function formatDate(iso) {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  }

  /* ─── States ── */
  if (loading) return (
    <main className="page">
      <div className="container">
        <div className="history-loading">
          <div className="spinner" />
          <p>Loading history…</p>
        </div>
      </div>
    </main>
  )

  if (error) return (
    <main className="page">
      <div className="container">
        <div className="history-error">⚠️ {error}</div>
      </div>
    </main>
  )

  return (
    <main className="page">
      <div className="container">

        {/* ─── Header ── */}
        <div className="history-header">
          <span className="badge badge-green">📚 Past Research</span>
          <h1>Research History</h1>
          <p>
            {reports.length === 0
              ? 'No saved reports yet.'
              : `${reports.length} saved report${reports.length !== 1 ? 's' : ''}`
            }
          </p>
        </div>

        {/* ─── Empty State ── */}
        {reports.length === 0 && (
          <div className="history-empty">
            <span className="history-empty-icon">🗂️</span>
            <h2>No research sessions yet</h2>
            <p>Generate a report and click <strong>💾 Save Report</strong> to see it here.</p>
            <Link to="/" className="btn btn-primary" style={{ marginTop: '1rem' }}>
              Start Researching
            </Link>
          </div>
        )}

        {/* ─── Report List ── */}
        <div className="history-list">
          {reports.map(report => (
            <div
              key={report.id}
              className={`history-card ${expanded === report.id ? 'expanded' : ''}`}
            >
              {/* Card Header — always visible, click to expand */}
              <div
                className="history-card-header"
                onClick={() => setExpanded(expanded === report.id ? null : report.id)}
              >
                <div className="history-card-meta">
                  <span className="history-card-query">"{report.query}"</span>
                  <div className="history-card-details">
                    <span>📄 {report.paper_count} sources</span>
                    <span>🕐 {formatDate(report.created_at)}</span>
                  </div>
                </div>
                <div className="history-card-actions">
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={(e) => handleDelete(report.id, e)}
                    title="Delete report"
                  >
                    🗑️
                  </button>
                  <span className="history-card-chevron">
                    {expanded === report.id ? '▲' : '▼'}
                  </span>
                </div>
              </div>

              {/* Expandable Report Content */}
              {expanded === report.id && (
                <div className="history-card-body">
                  <div className="report-content">
                    <ReactMarkdown>{report.content}</ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

      </div>
    </main>
  )
}

export default History
