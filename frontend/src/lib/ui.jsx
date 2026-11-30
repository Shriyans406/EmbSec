// High quality, professional UI building blocks shared by every page.
import { useState } from 'react'
import { Icon } from './icons'

const TONE = {
  SUCCEEDED: 'ok', FINISHED: 'ok', SUCCESS: 'ok', PASS: 'ok', pass: 'ok', success: 'ok', fixed: 'ok', accepted: 'ok',
  built: 'ok', same: 'muted', true: 'ok', connected: 'ok',
  FAILED: 'bad', FAIL: 'bad', fail: 'bad', failed: 'bad', critical: 'bad', high: 'bad', ERROR: 'bad', worse: 'bad',
  regression: 'bad', false: 'bad', dead: 'bad', offline: 'bad', BROKEN: 'bad',
  AWAITING_APPROVAL: 'warn', WAITING_APPROVAL: 'warn', medium: 'warn', partial: 'warn', flaky: 'warn', busy: 'warn',
  RUNNING: 'info', QUEUED: 'info', low: 'info', better: 'ok', open: 'warn', reproduced: 'bad',
  REJECTED: 'muted', CANCELLED: 'muted', EXPIRED: 'muted', STOPPED: 'muted', info: 'muted',
}

export function Badge({ value, tone }) {
  if (value === null || value === undefined || value === '') return <span className="muted">-</span>
  const valStr = String(value)
  const t = tone || TONE[valStr] || (valStr.includes('ok') ? 'ok' : valStr.includes('err') || valStr.includes('fail') ? 'bad' : 'muted')

  return (
    <span className={`badge ${t}`}>
      <span className={`badge-dot ${t}`} />
      <span className="badge-text">{valStr}</span>
    </span>
  )
}

export function Card({ title, actions, children, wide, icon }) {
  return (
    <section className={`card${wide ? ' wide' : ''}`}>
      {(title || actions) && (
        <header className="card-header">
          <div className="card-title-group">
            {icon && <span className="card-title-icon"><Icon name={icon} size={16} /></span>}
            <h3 className="card-title">{title}</h3>
          </div>
          {actions && <div className="actions">{actions}</div>}
        </header>
      )}
      <div className="card-body">
        {children}
      </div>
    </section>
  )
}

export function ErrorBox({ error }) {
  if (!error) return null
  return (
    <div className="error-callout" role="alert">
      <div className="callout-icon">
        <Icon name="alert-circle" size={18} />
      </div>
      <div className="callout-content">
        <span className="callout-code">{error.code || 'ERROR'}</span>
        <span className="callout-msg">{error.message || String(error)}</span>
      </div>
    </div>
  )
}

export function NoticeBox({ children, tone = 'warn' }) {
  return (
    <div className={`notice-callout ${tone}`}>
      <div className="callout-icon">
        <Icon name={tone === 'ok' ? 'check-circle' : tone === 'bad' ? 'alert-circle' : 'alert-triangle'} size={18} />
      </div>
      <div className="callout-content">
        {children}
      </div>
    </div>
  )
}

export function Empty({ children = 'Nothing here yet.', icon = 'info' }) {
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon name={icon} size={28} /></div>
      <p className="empty-text">{children}</p>
    </div>
  )
}

export function Table({ rows, cols, onRow, empty }) {
  if (!rows) {
    return (
      <div className="table-loading">
        <span className="spinner" />
        <span>Loading data ...</span>
      </div>
    )
  }
  if (!rows.length) return <Empty>{empty}</Empty>
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>{cols.map((c, idx) => <th key={c.key || c.label || idx}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i} onClick={onRow ? () => onRow(r) : undefined} className={onRow ? 'click' : ''}>
              {cols.map((c, idx) => (
                <td key={c.key || c.label || idx}>{c.render ? c.render(r) : fmt(r[c.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function fmt(v) {
  if (v === null || v === undefined || v === '') return <span className="muted">-</span>
  if (typeof v === 'boolean') return <Badge value={String(v)} />
  if (typeof v === 'object') return <code className="inline-code">{JSON.stringify(v).slice(0, 120)}</code>
  return String(v)
}

export function Json({ value }) {
  const [copied, setCopied] = useState(false)
  const jsonStr = JSON.stringify(value, null, 2)

  const copy = () => {
    navigator.clipboard?.writeText(jsonStr)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="code-panel">
      <div className="code-panel-bar">
        <span className="code-panel-label">JSON</span>
        <button className="code-copy-btn" onClick={copy} title="Copy JSON">
          <Icon name={copied ? 'check' : 'copy'} size={14} />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="json">{jsonStr}</pre>
    </div>
  )
}

// A deliberately small Markdown renderer for the reports the backend writes: headings, lists, tables, code, bold.
export function Markdown({ text }) {
  if (!text) return <Empty />
  const lines = text.split('\n')
  const out = []
  let i = 0
  const inline = (s, k) => {
    const parts = s.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
    return parts.map((p, j) =>
      p.startsWith('`') ? <code key={`${k}-${j}`} className="inline-code">{p.slice(1, -1)}</code>
        : p.startsWith('**') ? <strong key={`${k}-${j}`}>{p.slice(2, -2)}</strong> : p)
  }
  while (i < lines.length) {
    const l = lines[i]
    if (l.startsWith('```')) {
      const lang = l.slice(3).trim()
      const body = []
      i++
      while (i < lines.length && !lines[i].startsWith('```')) body.push(lines[i++])
      i++
      out.push(lang === 'diff' ? <Diff key={i} text={body.join('\n')} /> : (
        <pre key={i} className="code-block">{body.join('\n')}</pre>
      ))
      continue
    }
    if (l.startsWith('|')) {
      const rows = []
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++])
      const cells = (r) => r.split('|').slice(1, -1).map((c) => c.trim())
      const [head, , ...body] = rows
      out.push(
        <div className="table-wrap" key={i}>
          <table>
            <thead><tr>{cells(head).map((c, j) => <th key={j}>{inline(c, j)}</th>)}</tr></thead>
            <tbody>{body.map((r, k) => <tr key={k}>{cells(r).map((c, j) => <td key={j}>{inline(c, `${k}${j}`)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      )
      continue
    }
    const h = l.match(/^(#{1,3}) (.*)/)
    if (h) out.push(h[1].length === 1 ? <h2 key={i}>{inline(h[2], i)}</h2> : <h4 key={i}>{inline(h[2], i)}</h4>)
    else if (l.startsWith('- ')) {
      const items = []
      while (i < lines.length && lines[i].startsWith('- ')) items.push(lines[i++].slice(2))
      out.push(<ul key={i} className="md-list">{items.map((x, j) => <li key={j}>{inline(x, j)}</li>)}</ul>)
      continue
    } else if (l.trim()) out.push(<p key={i}>{inline(l, i)}</p>)
    i++
  }
  return <div className="markdown">{out}</div>
}

export function Diff({ text }) {
  const [copied, setCopied] = useState(false)
  if (!text) return <Empty>No code change recorded.</Empty>

  const copy = () => {
    navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="diff-panel">
      <div className="code-panel-bar">
        <span className="code-panel-label">Unified Patch Diff</span>
        <button className="code-copy-btn" onClick={copy}>
          <Icon name={copied ? 'check' : 'copy'} size={14} />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="diff">
        {text.split('\n').map((l, i) => {
          const c = l.startsWith('+++') || l.startsWith('---') ? 'file' : l.startsWith('+') ? 'add'
            : l.startsWith('-') ? 'del' : l.startsWith('@@') ? 'hunk' : ''
          return (
            <div key={i} className={`diff-line ${c}`}>
              <span className="diff-num">{i + 1}</span>
              <span className="diff-text">{l || ' '}</span>
            </div>
          )
        })}
      </pre>
    </div>
  )
}

// Typed confirmation: operator types the confirmation text of the proposal.
export function ConfirmDialog({ title, token, onConfirm, onClose, children }) {
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <div className="modal-icon warn">
            <Icon name="alert-triangle" size={22} />
          </div>
          <div>
            <h3>{title}</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>Operator Authorization Required</p>
          </div>
        </div>
        <div className="modal-body">
          {children}
          <div className="confirm-box">
            <label className="field">
              <span>Type <code className="inline-code confirm-token">{token}</code> to confirm:</span>
              <input autoFocus value={typed} onChange={(e) => setTyped(e.target.value)}
                placeholder={`Type "${token}"`} aria-label="confirmation text" />
            </label>
          </div>
          <ErrorBox error={err} />
        </div>
        <div className="modal-footer">
          <button onClick={onClose}>Cancel</button>
          <button className="danger" disabled={typed !== token || busy}
            onClick={async () => {
              setBusy(true)
              try {
                await onConfirm(typed)
                onClose()
              } catch (e) {
                setErr(e)
              } finally {
                setBusy(false)
              }
            }}>
            {busy ? 'Authorizing ...' : 'Approve & Execute'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

export function Stat({ label, value, tone, icon }) {
  const t = tone || TONE[String(value)] || ''
  return (
    <div className={`stat-card ${t}`}>
      <div className="stat-header">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon"><Icon name={icon} size={16} /></span>}
      </div>
      <div className="stat-value">{value ?? '-'}</div>
      {t && (
        <div className="stat-footer">
          <span className={`status-pill ${t}`}>
            <span className={`badge-dot ${t}`} />
            {t === 'ok' ? 'Normal' : t === 'warn' ? 'Attention' : t === 'bad' ? 'Alert' : t}
          </span>
        </div>
      )}
    </div>
  )
}

export function PageHeader({ title, desc, icon, badge, actions }) {
  return (
    <div className="page-header">
      <div className="page-header-main">
        <div className="page-title-row">
          {icon && <div className="page-title-icon"><Icon name={icon} size={22} /></div>}
          <h1 className="page-title">{title}</h1>
          {badge && <span className="page-title-badge">{badge}</span>}
        </div>
        {desc && <p className="page-desc">{desc}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </div>
  )
}
