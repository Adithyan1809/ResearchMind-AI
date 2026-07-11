import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/*
  vite.config.js — Vite Configuration
  =====================================

  The `server.proxy` section is the CORS fix.

  How it works:
  ─────────────
  When your app calls /api/semanticscholar/... (a relative URL),
  Vite intercepts it and forwards it to the real server.

  The browser thinks:
    "I'm talking to localhost:5173 — same origin, no CORS needed ✅"

  What actually happens:
    Vite → api.semanticscholar.org (server-to-server, no CORS restriction)
    Vite ← response
    Browser ← response from "localhost" (browser never knows the difference)

  This is a DEVELOPMENT-ONLY solution.
  In production (Phase 6), our FastAPI backend handles this properly.

  Proxy config options:
  ─────────────────────
  target:       The real server to forward requests to
  changeOrigin: Makes the request look like it came from the target's domain
                (some servers check the Host header — this prevents rejection)
  rewrite:      Strips our /api/semanticscholar prefix before sending upstream
                e.g. /api/semanticscholar/graph/v1/paper/search
                  → /graph/v1/paper/search (what the real API expects)
*/

export default defineConfig({
  plugins: [react()],

  server: {
    proxy: {
      // Semantic Scholar API proxy
      '/api/semanticscholar': {
        target: 'https://api.semanticscholar.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/semanticscholar/, ''),
      },

      // arXiv API proxy
      '/api/arxiv': {
        target: 'https://export.arxiv.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/arxiv/, ''),
      },
    },
  },
})
