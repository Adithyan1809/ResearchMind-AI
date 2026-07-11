/*
  Home.jsx — Landing Page
  =======================

  New Concepts in this file:
  ──────────────────────────
  1. useState — React's way to store data that changes over time
     Syntax: const [value, setValue] = useState(initialValue)
     When you call setValue(), React re-renders the component automatically.

  2. useNavigate — from react-router-dom
     Lets you programmatically navigate (e.g., go to /search on button click)

  3. Event handlers — functions that run when the user does something
     onClick, onChange, onKeyDown are common ones.

  4. Array.map() — transforms an array into JSX elements
     React needs a "key" prop on each mapped element (for performance).
*/

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './Home.css'

/*
  CONSTANT DATA — defined outside the component.
  Why? Because this data never changes, so there's no need to put it
  inside the component where it would be re-created on every render.
*/
const EXAMPLE_QUERIES = [
  'Compare GPT-4, Gemini, Claude for coding tasks',
  'Latest breakthroughs in quantum computing 2024',
  'Transformer architecture vs State Space Models',
  'CRISPR gene editing recent advances',
  'Diffusion models vs GANs for image generation',
]

const FEATURES = [
  {
    icon: '🔍',
    title: 'Multi-Source Search',
    desc: 'Searches arXiv, Semantic Scholar, and the web simultaneously to find the most relevant research.',
  },
  {
    icon: '🤖',
    title: 'AI Synthesis',
    desc: 'An autonomous agent reads and synthesizes findings from dozens of papers into a coherent report.',
  },
  {
    icon: '📊',
    title: 'Structured Reports',
    desc: 'Generates reports with citations, comparison tables, and key takeaways — ready to export.',
  },
  {
    icon: '📚',
    title: 'Research History',
    desc: 'All your past research sessions are saved so you can revisit and build on previous work.',
  },
]

function Home() {
  /*
    useState creates a "state variable" called query.
    - query: the current value (starts as empty string '')
    - setQuery: the function to UPDATE query
    Every time setQuery is called with a new value, React re-renders
    this component so the UI reflects the latest state.
  */
  const [query, setQuery] = useState('')

  /*
    useNavigate returns a function we can call to change the URL.
    navigate('/search?q=something') takes the user to the search page.
  */
  const navigate = useNavigate()

  /*
    This function runs when the user submits a search.
    We use URLSearchParams to properly encode the query into the URL.
    e.g., "GPT vs Claude" becomes "?q=GPT+vs+Claude"
  */
  function handleSearch() {
    const trimmed = query.trim()
    if (!trimmed) return  // Don't search if empty

    const params = new URLSearchParams({ q: trimmed })
    navigate(`/search?${params.toString()}`)
  }

  /*
    Handle pressing Enter in the input — feels more natural than
    forcing the user to click the button.
  */
  function handleKeyDown(event) {
    if (event.key === 'Enter') {
      handleSearch()
    }
  }

  /*
    When user clicks an example chip, fill the search box AND search.
  */
  function handleExampleClick(example) {
    setQuery(example)
    const params = new URLSearchParams({ q: example })
    navigate(`/search?${params.toString()}`)
  }

  /*
    The JSX (return value) is what gets rendered to the screen.
    Rules:
    - className instead of class
    - htmlFor instead of for (on labels)
    - Curly braces {} for JavaScript expressions inside JSX
    - All tags must be closed: <img /> not <img>
  */
  return (
    <main className="home page">
      {/* ── Hero ── */}
      <section className="hero">

        <div className="hero__eyebrow">
          <span className="badge badge-purple">✨ AI-Powered Research</span>
        </div>

        <h1 className="hero__title">
          Research anything.<br />
          <span className="gradient-text">Understand everything.</span>
        </h1>

        <p className="hero__subtitle">
          Ask a research question and ResearchMind autonomously searches academic
          papers, synthesizes findings, and generates a structured report — with
          citations.
        </p>

        {/* ── Search input ── */}
        <div className="hero__search">
          <div className="search-input-wrapper">
            <span className="search-icon">🔍</span>
            <input
              id="home-search-input"
              className="input"
              type="text"
              placeholder="e.g. Compare the latest LLMs for reasoning tasks..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>

          <button
            id="home-search-btn"
            className="btn btn-primary"
            onClick={handleSearch}
          >
            Research →
          </button>
        </div>

        {/* ── Example chips ── */}
        <div className="hero__examples">
          {/*
            .map() loops over the array and returns a JSX element for each item.
            "key" must be unique — we use the example text itself here.
            In real apps with database data, you'd use an ID.
          */}
          {EXAMPLE_QUERIES.map((example) => (
            <button
              key={example}
              className="example-chip"
              onClick={() => handleExampleClick(example)}
            >
              {example}
            </button>
          ))}
        </div>

      </section>

      {/* ── Features ── */}
      <section className="features">
        <p className="features__title">What ResearchMind does</p>
        <div className="features__grid">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="feature-card">
              <span className="feature-card__icon">{feature.icon}</span>
              <h3 className="feature-card__title">{feature.title}</h3>
              <p className="feature-card__desc">{feature.desc}</p>
            </div>
          ))}
        </div>
      </section>

    </main>
  )
}

export default Home
