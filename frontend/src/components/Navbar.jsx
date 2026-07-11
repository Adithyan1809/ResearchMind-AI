/*
  Navbar.jsx
  ==========
  This is your FIRST React component. Let's break it down.

  A React component is just a JavaScript FUNCTION that returns HTML-like syntax
  called JSX. The rules:
    1. Function name MUST start with a capital letter (Navbar, not navbar)
    2. Must return exactly ONE parent element (we use a <nav> here)
    3. "className" instead of "class" (class is a reserved word in JS)

  NavLink vs Link:
    Both come from react-router-dom and render <a> tags.
    NavLink automatically adds an "active" CSS class when you're on that route.
    Link is simpler — just navigates without adding any class.
    We use NavLink here so we can style the active page in the nav.
*/

import { NavLink } from 'react-router-dom'
import './Navbar.css'

function Navbar() {
  return (
    <nav className="navbar">
      <div className="container navbar__inner">

        {/* Logo — NavLink to "/" goes to the Home page */}
        <NavLink to="/" className="navbar__logo" id="navbar-logo">
          <div className="navbar__logo-icon">🔬</div>
          <span className="navbar__logo-text">
            Research<span>Mind</span>
          </span>
        </NavLink>

        {/* Navigation links */}
        <ul className="navbar__nav">

          {/*
            The "end" prop on the Home link is important:
            Without it, "/" would match ALL routes (since they all start with /)
            and the Home link would always be "active". "end" makes it exact match.
          */}
          <li>
            <NavLink to="/" end id="nav-home">
              🏠 Home
            </NavLink>
          </li>

          <li>
            <NavLink to="/search" id="nav-search">
              🔍 Search
            </NavLink>
          </li>

          <li>
            <NavLink to="/history" id="nav-history">
              📚 History
            </NavLink>
          </li>

        </ul>

      </div>
    </nav>
  )
}

/*
  We EXPORT the component so other files can IMPORT and USE it.
  This is standard JavaScript module syntax.
  "export default" means: this is the main thing this file provides.
*/
export default Navbar
