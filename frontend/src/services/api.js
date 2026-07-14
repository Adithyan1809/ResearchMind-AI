/*
  services/api.js — API Service Layer
  =====================================
  This file is ONLY responsible for talking to external APIs.
  Components import functions from here — they never write fetch() themselves.

  Why this pattern?
  - One place to change the API URL if it ever moves
  - Easy to test in isolation
  - Components stay focused on display logic, not network logic

  APIs we use (all FREE, no API key needed):
  ──────────────────────────────────────────
  Semantic Scholar: https://api.semanticscholar.org
    → Academic papers with citation counts, abstracts, authors
    → Returns JSON
    → Free, no auth, CORS-enabled (works from the browser)

  arXiv: https://export.arxiv.org/api/query
    → Preprints — very fast, cutting-edge papers
    → Returns XML (Atom feed) — we parse it with DOMParser
    → Free, no auth
*/

/* ─── Constants ─────────────────────────────────────────────── */

/*
  ⚠️  PROXY URLS — not the real API addresses!

  We use relative paths (/api/...) instead of the full external URLs.
  Vite intercepts these and forwards them to the real servers.
  This bypasses CORS in development.

  In production (Phase 6), FastAPI handles this — these URLs change.
*/
const SEMANTIC_SCHOLAR_BASE = '/api/semanticscholar/graph/v1'
const ARXIV_BASE = '/api/arxiv/api/query'

/*
  Optional Semantic Scholar API key.
  Free to request at: https://www.semanticscholar.org/product/api
  Add to .env as: VITE_S2_API_KEY=your_key_here
  Without it: ~1 req/5min (very strict). With it: 100 req/min.
*/
const S2_API_KEY = import.meta.env.VITE_S2_API_KEY || null

/* ─── Simple In-Memory Cache ────────────────────────────── */
/*
  A cache stores results so we don't re-fetch the same query.

  We use a JavaScript Map — like an object, but designed for
  storing key-value pairs with better performance.

    cache.set('RAG', { data: [...], timestamp: 1720000000000 })
    cache.get('RAG') → { data: [...], timestamp: 1720000000000 }
    cache.has('RAG') → true

  TTL (Time To Live) = how long cached data is considered "fresh".
  After TTL milliseconds, we discard it and fetch fresh data.
  We use 5 minutes — research papers don't change that fast.

  This cache lives in memory (RAM), so it clears when:
    - You refresh the page
    - You close the browser tab
  In Phase 6 we'll use a real cache (Redis) that persists.
*/
const cache = new Map()
const CACHE_TTL_MS = 5 * 60 * 1000  // 5 minutes in milliseconds

function getCached(key) {
  if (!cache.has(key)) return null

  const { data, timestamp } = cache.get(key)
  const isExpired = Date.now() - timestamp > CACHE_TTL_MS

  if (isExpired) {
    cache.delete(key)  // Clean up stale entry
    return null
  }

  return data
}

function setCached(key, data) {
  cache.set(key, { data, timestamp: Date.now() })
}

/*
  Fields we want Semantic Scholar to include in each paper.
  Asking for only what we need makes responses smaller and faster.
*/
const S2_FIELDS = [
  'title',
  'abstract',
  'authors',
  'year',
  'citationCount',
  'externalIds',   // includes ArXiv ID if the paper is on arXiv
  'openAccessPdf', // direct PDF link if freely available
  'publicationTypes',
].join(',')


/* ─── Helper: build a URL with query parameters ─────────────── */
/*
  We use URLSearchParams + a template string instead of new URL().

  WHY THE CHANGE:
    new URL('/relative/path') throws a TypeError — it requires an
    absolute URL like 'https://...'. When we switched to proxy paths
    (e.g. '/api/semanticscholar/...'), it crashed silently inside
    our try/catch and was reported as "could not reach".

  URLSearchParams encodes special characters safely:
    "GPT & BERT" → "GPT+%26+BERT"
    "C++ Rust"   → "C%2B%2B+Rust"

  The template string works with both relative paths ('/api/...') and
  absolute URLs ('https://...'), making it future-proof for Phase 6.
*/
function buildUrl(base, params) {
  const searchParams = new URLSearchParams(params)
  return `${base}?${searchParams.toString()}`
}


/* ─── Helper: handle fetch errors properly ───────────────── */
/*
  fetch() only throws on NETWORK errors (e.g., no internet).
  It does NOT throw for HTTP errors like 404 or 500 —
  we have to check res.ok ourselves. This surprises many beginners!

  We now accept optional `options` (e.g., { headers: {...} })
  so callers can pass API keys, content-type, etc.

  🧠 HTTP Headers concept:
    Headers are metadata sent alongside a request.
    Common ones:
      Content-Type: application/json   ← "I'm sending JSON"
      Authorization: Bearer token123   ← "Here's my auth token"
      x-api-key: abc123               ← Semantic Scholar uses this pattern
*/
async function safeFetch(url, options = {}) {
  const response = await fetch(url, options)

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`)
  }

  return response
}


/* ─── Semantic Scholar Search ────────────────────────────────── */
/*
  Searches for academic papers matching the query.

  Parameters:
    query (string)  — the user's research question
    limit (number)  — how many papers to fetch (default: 10)

  Returns: Array of paper objects, each with:
    { id, title, abstract, authors, year, citations, arxivId, pdfUrl }

  We shape (transform) the raw API response into a clean format.
  This is called "data normalization" — our UI only needs to know
  one shape of data, regardless of which API it came from.
*/
export async function searchSemanticScholar(query, limit = 10) {
  const url = buildUrl(`${SEMANTIC_SCHOLAR_BASE}/paper/search`, {
    query,
    fields: S2_FIELDS,
    limit,
  })

  /*
    Pass the API key as an HTTP header if we have one.
    x-api-key is Semantic Scholar's custom auth header.
    Without it: very strict rate limits (~1 req/5min)
    With it:    100 requests/minute — more than enough
  */
  const headers = {}
  if (S2_API_KEY) headers['x-api-key'] = S2_API_KEY

  const response = await safeFetch(url, { headers })
  const json = await response.json()

  /*
    The raw Semantic Scholar response looks like:
    {
      total: 1000,
      data: [
        {
          paperId: "abc123",
          title: "...",
          abstract: "...",
          authors: [{ name: "Alice" }, { name: "Bob" }],
          year: 2024,
          citationCount: 42,
          externalIds: { ArXiv: "2401.12345" },
          openAccessPdf: { url: "https://..." }
        },
        ...
      ]
    }

    We transform it into a simpler, consistent shape:
  */
  return (json.data || []).map((paper) => ({
    id:        paper.paperId,
    title:     paper.title     || 'Untitled',
    abstract:  paper.abstract  || 'No abstract available.',
    authors:   (paper.authors  || []).map((a) => a.name),
    year:      paper.year      || null,
    citations: paper.citationCount || 0,
    arxivId:   paper.externalIds?.ArXiv || null,
    pdfUrl:    paper.openAccessPdf?.url || null,
    source:    'Semantic Scholar',
  }))
}


/* ─── arXiv Search ───────────────────────────────────────────── */
/*
  arXiv uses an XML (Atom) format, not JSON.
  We parse it using the browser's built-in DOMParser.

  DOMParser works just like parsing HTML — you can use
  querySelector() on the XML tree to pull out data.
*/
export async function searchArxiv(query, limit = 5) {
  const url = buildUrl(ARXIV_BASE, {
    search_query: `all:${query}`,
    start: 0,
    max_results: limit,
    sortBy: 'relevance',
    sortOrder: 'descending',
  })

  const response = await safeFetch(url)
  const xmlText = await response.text()  // arXiv sends text/xml, not JSON

  // Parse the XML string into a DOM tree we can query
  const parser = new DOMParser()
  const xml = parser.parseFromString(xmlText, 'application/xml')

  // Each paper is an <entry> element in the Atom feed
  const entries = Array.from(xml.querySelectorAll('entry'))

  return entries.map((entry) => {
    // querySelector works on XML just like on HTML
    const id       = entry.querySelector('id')?.textContent?.trim() || ''
    const title    = entry.querySelector('title')?.textContent?.trim() || 'Untitled'
    const abstract = entry.querySelector('summary')?.textContent?.trim() || ''
    const year     = entry.querySelector('published')?.textContent?.slice(0, 4) || null

    const authors  = Array.from(entry.querySelectorAll('author name'))
                         .map((n) => n.textContent?.trim())

    // arXiv IDs look like: http://arxiv.org/abs/2401.12345v1
    // We extract just the "2401.12345" part
    const arxivId  = id.replace(/http:\/\/arxiv\.org\/abs\//, '').replace(/v\d+$/, '')

    return {
      id:        arxivId || id,
      title,
      abstract,
      authors,
      year,
      citations: null,   // arXiv doesn't provide citation counts
      arxivId,
      pdfUrl:    `https://arxiv.org/pdf/${arxivId}`,
      source:    'arXiv',
    }
  })
}


/* ─── Backend API URL ─────────────────────────────────────── */
/*
  In Phase 4, ALL external API calls move to our FastAPI backend.
  The browser now only talks to OUR server — never directly to arXiv/S2.

  Benefits:
    ✅ No more CORS issues (browser ↔ our server is always allowed)
    ✅ No more 429s from S2 (server-to-server gets higher rate limits)
    ✅ API keys stay on the server, never exposed in browser

  In production this would be an environment variable pointing to
  your deployed server URL (e.g., https://api.researchmind.ai).
  For local dev we hardcode localhost:8000.
*/
const BACKEND_URL = 'http://localhost:8000'


/* ─── Combined Search (with cache) ───────────────────────── */
export async function searchAll(query) {
  const cacheKey = query.trim().toLowerCase()

  // 1. Check cache first — return instantly if we have fresh data
  const cached = getCached(cacheKey)
  if (cached) {
    console.log(`[Cache HIT] "${query}" — skipping API calls`)
    return cached
  }

  console.log(`[Cache MISS] "${query}" — calling FastAPI backend`)

  // 2. Single call to our backend — it handles both arXiv + S2 internally
  //    This replaces the old Promise.allSettled([searchS2(), searchArxiv()])
  //    The backend returns the SAME shape: { papers: [...], errors: {...} }
  //    so nothing else in the codebase needs to change.
  const response = await safeFetch(
    `${BACKEND_URL}/api/search?q=${encodeURIComponent(query)}`
  )
  const result = await response.json()

  // 3. Only cache if we got at least some results
  if (result.papers.length > 0) {
    setCached(cacheKey, result)
  }

  return result
}


/* ─── Report Persistence ──────────────────────────────────── */

export async function saveReport(query, content, paperCount) {
  const response = await safeFetch(`${BACKEND_URL}/api/report/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, content, paper_count: paperCount })
  })
  return response.json()
}

export async function fetchHistory() {
  const response = await safeFetch(`${BACKEND_URL}/api/history`)
  return response.json()  // { reports: [...] }
}

export async function deleteReport(id) {
  const response = await safeFetch(`${BACKEND_URL}/api/report/${id}`, {
    method: 'DELETE'
  })
  return response.json()  // { deleted: true, id: "..." }
}
