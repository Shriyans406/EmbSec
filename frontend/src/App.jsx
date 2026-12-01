import { useEffect, useState } from 'react'
import { api, can, get, saveSession, session } from './lib/api'
import { HardwareLed } from './lib/embedded'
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
    return localStorage.getItem('aeisp_theme') || 'dark' // Default to embedded dark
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
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
          <span>{theme === 'dark' ? 'Lab Light' : 'Studio Dark'}</span>
        </button>
      </div>
      <div className="login-card">
        <div className="login-brand">
          <div className="login-logo-chip">
            <Icon name="chip" size={26} />
          </div>
          <h1>AEISP</h1>
          <span className="brand-subtitle">Embedded Security Studio &amp; Target Console</span>
        </div>

        <p className="login-desc">
          Hardware-in-the-loop firmware verification, on-board fault fuzzing, microsecond profiling, and cryptographic audit records.
        </p>

        <form onSubmit={submit} className="login-form">
          <div className="field">
            <span className="field-label">Hardware Authentication Token</span>
            <div className="input-with-icon">
              <Icon name="key" size={15} className="input-icon" />
              <input
                type="password"
                placeholder="Enter operator, agent, or viewer key"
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
                <span>Initializing Target Link ...</span>
              </>
            ) : (
              <>
                <span>Connect Hardware Workbench</span>
                <Icon name="arrow-right" size={15} />
              </>
            )}
          </button>
        </form>

        <div className="login-footer">
          <div className="role-tags">
            <span className="role-tag operator">Operator: Physical Flashing &amp; Deployment</span>
            <span className="role-tag agent">Agent: Autonomous Synthesis &amp; Testing</span>
            <span className="role-tag viewer">Viewer: Telemetry &amp; Audit Monitor</span>
          </div>
          <p className="login-hint">
            Tokens provisioned in <code>.env</code> &bull; Query with <code>python -m app.cli show-tokens</code>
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
  const [deviceStatus, setDeviceStatus] = useState(null)
  const { theme, toggle: toggleTheme } = useTheme()
  const path = useHash()
  const [section, ...rest] = path.split('/')
  const page = PAGES.find((p) => p.path === section) || PAGES[0]

  useEffect(() => {
    const check = () => {
      get('/health').then(setHealth).catch(() => setHealth(null))
      get('/device/status').then(setDeviceStatus).catch(() => setDeviceStatus(null))
      get('/jobs?status=AWAITING_APPROVAL&limit=20')
        .then((jobs) => setWaitingCount(Array.isArray(jobs) ? jobs.length : 0))
        .catch(() => setWaitingCount(0))
    }
    check()
    const t = setInterval(check, 8000)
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
      deviceStatus={deviceStatus}
    />
  )
}

function Shell({ s, setS, health, page, rest, theme, toggleTheme, waitingCount, deviceStatus }) {
  const live = useLive(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const Page = page.component
  const connected = deviceStatus?.connected

  return (
    <div className={`app-shell ${sidebarOpen ? 'sidebar-expanded' : ''}`}>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Embedded Hardware Workbench Sidebar */}
      <aside className="app-sidebar">
        <div className="sidebar-header">
          <div className="brand-lockup">
            <div className="brand-icon">
              <Icon name="chip" size={18} />
            </div>
            <div className="brand-text">
              <span className="brand-title">AEISP</span>
              <span className="brand-tag">Embedded Studio</span>
            </div>
          </div>
          <button className="sidebar-close-btn" onClick={() => setSidebarOpen(false)}>
            <Icon name="x" size={16} />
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
                          <Icon name={p.icon || 'overview'} size={16} />
                        </span>
                        <span className="nav-link-text">{p.label}</span>
                        {showBadge && (
                          <span className="nav-badge-alert">{waitingCount}</span>
                        )}
                      </a>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        {/* Embedded Telemetry Footer */}
        <div className="sidebar-footer">
          <div className="system-telemetry">
            <div className="telemetry-item">
              <HardwareLed color={connected ? 'green' : 'red'} active={connected !== false} label="TARGET" />
              <span className="telemetry-label">RP2040</span>
              <span className="telemetry-val" style={{ color: connected ? '#00e676' : '#ff5252' }}>
                {connected ? '3.3V CDC' : 'OFFLINE'}
              </span>
            </div>
            <div className="telemetry-item">
              <HardwareLed color="amber" active={live === 'live'} label="SOCKET" blinking={live === 'live'} />
              <span className="telemetry-label">FEED</span>
              <span className="telemetry-val">{live}</span>
            </div>
            <div className="telemetry-item">
              <HardwareLed color="cyan" active={!!health} label="CORE" />
              <span className="telemetry-label">ENGINE</span>
              <span className="telemetry-val">{health ? `v${health.version}` : 'HALTED'}</span>
            </div>
          </div>

          <div className="user-profile-bar">
            <div className="user-avatar">
              <Icon name="bot" size={15} />
            </div>
            <div className="user-info">
              <span className="user-name">Active Session</span>
              <span className={`user-role-badge ${s.role}`}>{s.role}</span>
            </div>
            <button
              className="signout-btn"
              title="Disconnect session"
              onClick={() => {
                closeLive()
                saveSession(null)
                setS(null)
              }}
            >
              <Icon name="logout" size={14} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workbench Area */}
      <div className="app-main-wrapper">
        <header className="app-header">
          <div className="header-left">
            <button
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Toggle navigation"
            >
              <Icon name="menu" size={18} />
            </button>
            <div className="breadcrumbs">
              <span className="crumb-root">AEISP_STUDIO</span>
              <Icon name="chevron-right" size={12} className="crumb-sep" />
              <span className="crumb-cat">{page.category}</span>
              <Icon name="chevron-right" size={12} className="crumb-sep" />
              <span className="crumb-current">{page.label}</span>
            </div>
          </div>

          <div className="header-right">
            {/* Live Hardware Indicators */}
            <div className="header-status-pill">
              <HardwareLed color={connected ? 'green' : 'red'} active={connected !== false} />
              <span>{connected ? 'TARGET LINK: ONLINE (125MHz)' : 'TARGET: NO CARRIER'}</span>
            </div>

            {waitingCount > 0 && (
              <a href="#/approvals" className="header-alert-pill">
                <Icon name="alert-triangle" size={13} />
                <span>{waitingCount} FLASH GATE{waitingCount > 1 ? 'S' : ''} PENDING</span>
              </a>
            )}

            <button
              className="theme-toggle-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Lab Light' : 'Studio Dark'}`}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={15} />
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
