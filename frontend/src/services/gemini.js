/*
  services/gemini.js — Gemini AI Service
  ========================================
  This file handles ALL communication with Google's Gemini AI.

  New concepts here:
  ──────────────────
  1. import.meta.env  — how Vite exposes .env variables to your code
  2. GoogleGenerativeAI SDK — the official library that wraps the Gemini REST API
  3. Streaming — instead of waiting for the full response, we get it chunk by chunk
  4. Async generators — a function that yields values over time (used for streaming)
  5. Prompt engineering — writing instructions that get great AI output


*/

import { GoogleGenerativeAI } from '@google/generative-ai'

/* ─── Initialize the SDK ────────────────────────────────────── */
/*
  import.meta.env is Vite's way of accessing .env variables.
  VITE_ prefix is required — Vite only exposes prefixed vars to the browser.

  Why not just hardcode the key?
    "AIzaSy..." in your source code would get committed to Git,
    visible on GitHub forever (even if you delete it later —
    git history keeps everything). .env solves this completely.

  ⚠️ In Phase 6, we move this to the FastAPI backend so the key
  never touches the browser at all. For now, .env is fine for learning.
*/
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY

// This is the entry point to the Gemini SDK
const genAI = new GoogleGenerativeAI(API_KEY)

/*
  gemini-3.5-flash — confirmed working free-tier model (2025)
  Free tier via Google AI Studio: https://aistudio.google.com
  Check current models: https://ai.google.dev/gemini-api/docs/models
*/
const model = genAI.getGenerativeModel({ model: 'gemini-3.5-flash' })

/* ─── Prompt Builder ────────────────────────────────────────── */
/*
  This is the MOST IMPORTANT function in this file.
  The prompt is the instruction we give the AI.

  Prompt engineering principles we use:
  ──────────────────────────────────────
  1. ROLE: "You are an expert research analyst" — LLMs perform better
     when given a persona. It sets the tone and expertise level.

  2. CONTEXT: Give the AI structured data (not raw JSON).
     We format each paper clearly so the AI can reference them.

  3. TASK: Be explicit about exactly what we want.
     Vague prompts get vague answers. Specific prompts get specific answers.

  4. FORMAT: Tell it HOW to format the output.
     "Use Markdown" + "cite as [1], [2]" = professional, structured output.

  5. CONSTRAINTS: "Be specific, don't make up facts not in the papers"
     LLMs can "hallucinate" (make up plausible-sounding but false info).
     Grounding them in provided sources reduces this significantly.
*/
function buildResearchPrompt(query, papers) {
  /*
    Format each paper into a readable block.
    Numbered so the AI can cite them as [1], [2], etc.
  */
  const papersText = papers
    .map((paper, index) => {
      const authors = paper.authors.slice(0, 3).join(', ') +
        (paper.authors.length > 3 ? ' et al.' : '')
      return `
[${index + 1}] "${paper.title}"
Authors: ${authors}
Year: ${paper.year || 'Unknown'}
Citations: ${paper.citations !== null ? paper.citations.toLocaleString() : 'N/A'}
Source: ${paper.source}
Abstract: ${paper.abstract || 'No abstract available.'}
`.trim()
    })
    .join('\n\n---\n\n')

  /*
    The actual prompt. Notice:
    - Clear role assignment at the start
    - Structured data (numbered papers)
    - Explicit section requirements
    - Format instructions (Markdown, citations)
    - Anti-hallucination instruction at the end
  */
  return `You are an expert research analyst and academic writer.

A user asked the following research question:
"${query}"

I have gathered ${papers.length} relevant academic papers from Semantic Scholar and arXiv. 
Please analyze them and write a comprehensive, well-structured research report.

═══════════════════════════════════════
PAPERS:
═══════════════════════════════════════

${papersText}

═══════════════════════════════════════
REPORT REQUIREMENTS:
═══════════════════════════════════════

Write a professional research report with EXACTLY these sections in order:

## Executive Summary
2-3 sentences summarizing the current state of research on this topic.

## Key Findings
5-7 bullet points of the most important discoveries/conclusions from these papers.
Cite papers using their numbers, e.g. [1], [3].

## Detailed Analysis
3-4 paragraphs discussing themes, patterns, agreements, and contradictions across the papers.
Compare methodologies. Note which papers are most influential (high citations).

## Research Landscape
A brief assessment of:
- How mature is this field?
- What approaches dominate?
- Where do researchers disagree?

## Conclusion & Future Directions
2-3 paragraphs wrapping up and suggesting where research is headed.

═══════════════════════════════════════
FORMATTING RULES:
═══════════════════════════════════════
- Use Markdown formatting (## headers, **bold**, bullet points)
- Cite papers by number like [1], [2], [4] after relevant statements
- Be specific — quote or paraphrase actual content from the abstracts
- Do NOT make up facts, statistics, or claims not present in the papers
- Write for an intelligent but non-specialist audience
`
}


/* ─── Main Export: Generate Report (Streaming) ──────────────── */
/*
  This is an ASYNC GENERATOR function — note the "async function*" syntax.

  Regular function:    returns one value, then stops
  Async generator:     yields many values over time using "yield"
                       The caller reads each value as it arrives

  This is perfect for streaming AI responses.
  Instead of waiting 10 seconds for the full report, we get text
  chunk by chunk and show it to the user in real-time.

  Usage in a component:
    for await (const chunk of generateReport(query, papers)) {
      setReportText(prev => prev + chunk)  // append each chunk
    }
*/
export async function* generateReport(query, papers) {
  if (!API_KEY || API_KEY === 'your_gemini_api_key_here') {
    throw new Error('Gemini API key not set. Add VITE_GEMINI_API_KEY to your .env file.')
  }

  if (!papers || papers.length === 0) {
    throw new Error('No papers provided. Please search for papers first.')
  }

  const prompt = buildResearchPrompt(query, papers)

  /*
    generateContentStream() returns a stream.
    Each "chunk" is a piece of the response as the AI generates it.

    The AI doesn't wait to finish the whole response — it sends
    tokens as it produces them, just like how you see ChatGPT type.

    "for await...of" loops over async iterables — values that
    arrive asynchronously over time (perfect for streams).
  */
  const result = await model.generateContentStream(prompt)

  for await (const chunk of result.stream) {
    const text = chunk.text()
    if (text) {
      yield text  // ← "yield" sends this chunk to whoever is listening
    }
  }
}


/* ─── Token counter (educational utility) ──────────────────── */
/*
  Tokens are the unit LLMs think in.
  1 token ≈ 0.75 words in English.
  "Hello world" = 2 tokens. A full paper abstract ≈ 100-200 tokens.

  This helps us understand API usage and costs.
  Gemini's free tier: 1,000,000 tokens/day.
*/
export function estimateTokens(papers) {
  const totalChars = papers.reduce((sum, p) => {
    return sum + (p.abstract?.length || 0) + (p.title?.length || 0)
  }, 0)
  // Rough estimate: 1 token ≈ 4 characters
  return Math.round(totalChars / 4)
}
