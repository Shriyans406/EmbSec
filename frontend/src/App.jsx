import { useEffect, useState } from 'react'
import { api, can, get, saveSession, session } from './lib/api'
import { Icon } from './lib/icons'
import { closeLive, useLive } from './lib/live'
import { ErrorBox } from './lib/ui'
import { NAV_CATEGORIES, PAGES } from './pages'

function useHash() {
  const [hash, setHash] = useState(() => location.hash.slice(2) || 'overview')
  useEffect(() => {
    const on = () => setHash(location.hash.slice(2) || 'overview')
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return hash
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('aeisp_theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('aeisp_theme', theme)
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  return { theme, toggle }
}

function Login({ onLogin, theme, toggleTheme }) {
  const [token, setToken] = useState('')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!token.trim()) return
    setBusy(true)
    setErr(null)
    try {
      const info = await api('/system/info', { token: token.trim() })
      const s = { token: token.trim(), role: info.you?.role || 'operator', version: info.version }
      saveSession(s)
      onLogin(s)
    } catch (ex) {
      setErr(ex)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-wrapper">
      <div className="login-mesh-bg" />
      <div className="login-theme-bar">
        <button className="theme-toggle-btn" onClick={toggleTheme} title="Toggle theme">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
          <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo-chip">
            <Icon name="shield-check" size={28} />
          </div>
          <h1>AEISP</h1>
          <span className="brand-subtitle">Agentic Embedded Intelligence &amp; Security Platform</span>
        </div>

        <p className="login-desc">
          Unified control plane for autonomous firmware verification, on-board fuzzing, and cryptographic audit records.
        </p>

        <form onSubmit={submit} className="login-form">
          <div className="field">
            <span className="field-label">Access Token</span>
            <div className="input-with-icon">
              <Icon name="key" size={16} className="input-icon" />
              <input
                type="password"
                placeholder="Enter viewer, agent, or operator token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                aria-label="API token"
                autoFocus
              />
            </div>
          </div>

          <ErrorBox error={err} />

          <button className="primary login-btn" disabled={!token.trim() || busy}>
            {busy ? (
              <>
                <span className="spinner" />
                <span>Authenticating ...</span>
              </>
            ) : (
              <>
                <span>Sign in to Control Room</span>
                <Icon name="arrow-right" size={16} />
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          <div className="role-tags">
            <span className="role-tag operator">Operator: Full Authorization</span>
            <span className="role-tag agent">Agent: Autonomous Tools</span>
            <span className="role-tag viewer">Viewer: Read-only</span>
          </div>
          <p className="login-hint">
            Tokens are provisioned in <code>.env</code>. Run <code>python -m app.cli show-tokens</code> in your terminal.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [s, setS] = useState(session)
  const [health, setHealth] = useState(null)
  const [waitingCount, setWaitingCount] = useState(0)
  const { theme, toggle: toggleTheme } = useTheme()
  const path = useHash()
  const [section, ...rest] = path.split('/')
  const page = PAGES.find((p) => p.path === section) || PAGES[0]

  useEffect(() => {
    const check = () => {
      get('/health').then(setHealth).catch(() => setHealth(null))
      get('/jobs?status=AWAITING_APPROVAL&limit=20')
        .then((jobs) => setWaitingCount(Array.isArray(jobs) ? jobs.length : 0))
        .catch(() => setWaitingCount(0))
    }
    check()
    const t = setInterval(check, 10000)
    return () => clearInterval(t)
  }, [])

  if (!s) return <Login onLogin={setS} theme={theme} toggleTheme={toggleTheme} />
  return (
    <Shell
      s={s}
      setS={setS}
      health={health}
      page={page}
      rest={rest}
      theme={theme}
      toggleTheme={toggleTheme}
      waitingCount={waitingCount}
    />
  )
}

function Shell({ s, setS, health, page, rest, theme, toggleTheme, waitingCount }) {
  const live = useLive(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const Page = page.component

  return (
    <div className={`app-shell ${sidebarOpen ? 'sidebar-expanded' : ''}`}>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main Sidebar */}
      <aside className="app-sidebar">
        <div className="sidebar-header">
          <div className="brand-lockup">
            <div className="brand-icon">
              <Icon name="shield-check" size={20} />
            </div>
            <div className="brand-text">
              <span className="brand-title">AEISP</span>
              <span className="brand-tag">Embedded Ops</span>
            </div>
          </div>
          <button className="sidebar-close-btn" onClick={() => setSidebarOpen(false)}>
            <Icon name="x" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_CATEGORIES.map((cat) => {
            const catPages = PAGES.filter(
              (p) => p.category === cat.id && can(s.role, p.need || 'viewer')
            )
            if (!catPages.length) return null

            return (
              <div key={cat.id} className="nav-group">
                <div className="nav-group-title">{cat.label}</div>
                <div className="nav-group-items">
                  {catPages.map((p) => {
                    const active = p.path === page.path
                    const showBadge = p.path === 'approvals' && waitingCount > 0
                    return (
                      <a
                        key={p.path}
                        href={`#/${p.path}`}
                        className={`nav-link ${active ? 'active' : ''}`}
                        onClick={() => setSidebarOpen(false)}
                      >
                        <span className="nav-link-icon">
                          <Icon name={p.icon || 'overview'} size={18} />
                        </span>
                        <span className="nav-link-text">{p.label}</span>
                        {showBadge && (
                          <span className="nav-badge-alert">{waitingCount}</span>
                        )}
                        {active && <span className="nav-active-pill" />}
                      </a>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        {/* Sidebar Footer User & Status */}
        <div className="sidebar-footer">
          <div className="system-telemetry">
            <div className="telemetry-item">
              <span className={`status-dot ${health ? 'online' : 'offline'}`} />
              <span className="telemetry-label">Backend</span>
              <span className="telemetry-val">{health ? `v${health.version}` : 'Offline'}</span>
            </div>
            <div className="telemetry-item">
              <span className={`status-dot ${live === 'live' ? 'online' : 'connecting'}`} />
              <span className="telemetry-label">Socket</span>
              <span className="telemetry-val">{live}</span>
            </div>
          </div>

          <div className="user-profile-bar">
            <div className="user-avatar">
              <Icon name="bot" size={16} />
            </div>
            <div className="user-info">
              <span className="user-name">Session Role</span>
              <span className={`user-role-badge ${s.role}`}>{s.role}</span>
            </div>
            <button
              className="signout-btn"
              title="Sign out"
              onClick={() => {
                closeLive()
                saveSession(null)
                setS(null)
              }}
            >
              <Icon name="logout" size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="app-main-wrapper">
        <header className="app-header">
          <div className="header-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Toggle navigation"
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="breadcrumbs">
              <span className="crumb-root">AEISP</span>
              <Icon name="chevron-right" size={14} className="crumb-sep" />
              <span className="crumb-cat">{page.category || 'Platform'}</span>
              <Icon name="chevron-right" size={14} className="crumb-sep" />
              <span className="crumb-current">{page.label}</span>
            </div>
          </div>

          <div className="header-right">
            {waitingCount > 0 && (
              <a href="#/approvals" className="header-alert-pill">
                <Icon name="alert-triangle" size={14} />
                <span>{waitingCount} Pending Approval{waitingCount > 1 ? 's' : ''}</span>
              </a>
            )}

            <div className="header-status-pill">
              <span className={`status-dot ${health ? 'online' : 'offline'}`} />
              <span>{health ? 'Engine Active' : 'Engine Offline'}</span>
            </div>

            <button
              className="theme-toggle-btn header-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>

            <div className={`role-chip ${s.role}`}>
              <span className="role-chip-dot" />
              <span>{s.role}</span>
            </div>
          </div>
        </header>

        <main className="app-main-content">
          <Page role={s.role} params={rest} />
        </main>
      </div>
    </div>
  )
}
