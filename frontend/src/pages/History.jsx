/* History.jsx — Research History Page */

function History() {
  return (
    <main className="page">
      <div className="container">

        <div style={{ marginBottom: 'var(--space-8)' }}>
          <span className="badge badge-green">📚 Past Research</span>
          <h1 style={{ marginTop: 'var(--space-4)' }}>Research History</h1>
          <p style={{ marginTop: 'var(--space-3)' }}>
            Your saved research sessions will appear here.
          </p>
        </div>

        {/* Empty state */}
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: 'var(--space-16)',
          background: 'var(--color-surface)',
          border: '1px dashed var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          textAlign: 'center',
          gap: 'var(--space-4)'
        }}>
          <span style={{ fontSize: '3rem' }}>🗂️</span>
          <h2 style={{ fontSize: '1.25rem' }}>No research sessions yet</h2>
          <p>Start a research query on the Home page to see your history here.</p>
          <div className="phase-tag" style={{
            padding: 'var(--space-2) var(--space-6)',
            background: 'rgba(52, 211, 153, 0.1)',
            border: '1px solid rgba(52, 211, 153, 0.3)',
            borderRadius: 'var(--radius-full)',
            color: 'var(--color-success)',
            fontSize: '0.8125rem',
            fontWeight: 600,
          }}>
            Persistence added in Phase 6
          </div>
        </div>

      </div>
    </main>
  )
}

export default History
