import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, Json, PageHeader, Table } from '../lib/ui'

function Suite({ name, role }) {
  const suite = usePoll(() => get(`/tests/suites/${name}`), 0, [name])
  const history = usePoll(() => get(`/tests/suites/${name}/history`), 15000, [name])
  const [tab, setTab] = useState('cases')
  const [extra, setExtra] = useState(null)
  const [err, setErr] = useState(null)
  const [running, setRunning] = useState(false)

  const load = async (what) => {
    setTab(what)
    setExtra(null)
    try {
      setExtra(await get(`/tests/suites/${name}/${what}`))
    } catch (e) {
      setExtra({ error: e.message })
    }
  }

  const run = async () => {
    setErr(null)
    setRunning(true)
    try {
      await post(`/tests/suites/${name}/run`, { repeat: 1 })
      setTimeout(history.reload, 1500)
    } catch (e) {
      setErr(e)
    } finally {
      setRunning(false)
    }
  }

  const s = suite.data
  if (!s) return null

  return (
    <Card
      title={`Test Suite: ${s.name}`}
      icon="tests"
      actions={
        <div className="row">
          <span className="muted" style={{ fontSize: 12 }}>
            Rev {s.revision}{s.builtin ? ' &bull; Built-in' : ''}{s.project ? ` &bull; ${s.project}` : ''}
          </span>
          {can(role, 'agent') && (
            <button className="primary" onClick={run} disabled={running}>
              <Icon name="check-square" size={14} />
              <span>{running ? 'Executing ...' : 'Run on Board'}</span>
            </button>
          )}
        </div>
      }
    >
      <ErrorBox error={err} />
      <div className="tabs">
        {['cases', 'history', 'regression', 'coverage'].map((t) => (
          <button
            key={t}
            className={tab === t ? 'on' : ''}
            onClick={() => (['regression', 'coverage'].includes(t) ? load(t) : setTab(t))}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'cases' && (
        <Table
          rows={s.cases}
          cols={[
            { key: 'name', label: 'Case Name', render: (c) => <b>{c.name}</b> },
            { label: 'Hardware Command', render: (c) => <code className="inline-code">{c.command}</code> },
            { label: 'Expected Assertion', render: (c) => <code className="inline-code">{JSON.stringify(c.expect)}</code> },
            { label: 'Enabled', render: (c) => <Badge value={String(c.enabled)} /> },
          ]}
        />
      )}

      {tab === 'history' && (
        <Table
          rows={history.data?.builds}
          empty="Never run on a known build."
          cols={[
            { label: 'Build', render: (r) => <code>#{r.build_id}</code> },
            { label: 'Verdict', render: (r) => <Badge value={r.failed ? 'FAILED' : 'PASS'} /> },
            { label: 'Pass Rate', render: (r) => `${r.passed}/${r.total}` },
            { key: 'fw_version', label: 'Firmware Version' },
            { label: 'Executed At', render: (r) => when(r.started_at) },
          ]}
        />
      )}

      {tab === 'regression' && extra && (
        extra.error ? (
          <p className="muted">{extra.error}</p>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0 14px' }}>
              <Badge value={extra.verdict} />
              <span className="muted">
                Build #{extra.baseline?.build_id} &rarr; #{extra.current?.build_id ?? '-'}
              </span>
            </div>
            <Table
              rows={[
                ...(extra.regressed || []).map((x) => ({ ...x, change: 'regressed' })),
                ...(extra.fixed || []).map((x) => ({ ...x, change: 'fixed' })),
              ]}
              empty="No regressions or diffs detected against baseline."
              cols={[
                { key: 'name', label: 'Test Case' },
                {
                  label: 'Status Shift',
                  render: (x) => <Badge value={x.change === 'fixed' ? 'better' : 'worse'} />,
                },
                { label: 'Prior Baseline', render: (x) => <code className="inline-code">{x.before}</code> },
                { label: 'Current Output', render: (x) => <code className="inline-code">{x.after}</code> },
              ]}
            />
          </>
        )
      )}

      {tab === 'coverage' && extra && <Json value={extra} />}
    </Card>
  )
}

export default function Tests({ role }) {
  const suites = usePoll(() => get('/tests/suites'), 15000)

  return (
    <>
      <PageHeader
        title="Hardware Test Suites"
        desc="Automated test runners executing physical verification cases against on-board firmware builds"
        icon="tests"
        actions={
          <button onClick={suites.reload} title="Refresh Suites">
            <Icon name="refresh" size={14} className={suites.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      {(suites.data || []).map((s) => (
        <Suite key={s.name} name={s.name} role={role} />
      ))}
    </>
  )
}
