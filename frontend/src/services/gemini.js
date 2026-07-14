/*
  services/gemini.js — AI Generation Service (Backend Proxy)
  ==========================================================
  In Phase 5, all AI logic moved to our Python backend!
  
  This file no longer needs the Google Generative AI SDK, nor does it
  hold the API key. Instead, it sends the papers to our FastAPI server,
  which streams the response back to us using Server-Sent Events (SSE).

  New concepts here:
  ──────────────────
  1. Fetch Streaming API — reading a response as it arrives using a Reader
  2. TextDecoder — converting raw bytes into strings
  3. Async Generators — we still yield chunks, so Report.jsx doesn't 
     need to change its `for await` loop at all!
*/

const BACKEND_URL = 'http://localhost:8000'

/* ─── Main Export: Generate Report (Streaming) ──────────────── */
export async function* generateReport(query, papers) {
  if (!papers || papers.length === 0) {
    throw new Error('No papers provided. Please search for papers first.')
  }

  // 1. Send the POST request to our FastAPI backend
  const response = await fetch(`${BACKEND_URL}/api/report`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query,
      papers
    })
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`Backend Error (${response.status}): ${errText}`)
  }

  // 2. Consume the streaming response using the native Streams API
  const reader = response.body.getReader()
  const decoder = new TextDecoder("utf-8")

  try {
    while (true) {
      const { done, value } = await reader.read()
      
      if (done) {
        break
      }
      
      // value is a Uint8Array (raw bytes). We decode it to a string.
      const chunkText = decoder.decode(value, { stream: true })
      if (chunkText) {
        yield chunkText
      }
    }
  } finally {
    reader.releaseLock()
  }
}

/* ─── Token counter (educational utility) ──────────────────── */
export function estimateTokens(papers) {
  const totalChars = papers.reduce((sum, p) => {
    return sum + (p.abstract?.length || 0) + (p.title?.length || 0)
  }, 0)
  // Rough estimate: 1 token ≈ 4 characters
  return Math.round(totalChars / 4)
}
