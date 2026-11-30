import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, PageHeader, Table } from '../lib/ui'

// Line chart of one measurement over the benchmark's runs (oldest left).
function Trend({ runs, name }) {
  const pts = runs.filter((r) => r.commands[name] != null).reverse()
  if (pts.length < 2) return null
  const vals = pts.map((r) => r.commands[name])
  const max = Math.max(...vals) * 1.1 || 1
  const W = 320, H = 70
  const xy = vals.map((v, i) => [(i / (vals.length - 1)) * (W - 10) + 5, H - 5 - (v / max) * (H - 10)])

  return (
    <svg width={W} height={H} role="img" aria-label={`${name} over runs`} style={{ overflow: 'visible' }}>
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={xy.map((p) => p.join(',')).join(' ')}
      />
      {xy.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r="3.5"
          fill={pts[i].baseline ? 'var(--ok)' : 'var(--accent)'}
          stroke="var(--bg-surface)"
          strokeWidth="1.5"
        >
          <title>{`build #${pts[i].build_id}: ${vals[i]}`}</title>
        </circle>
      ))}
    </svg>
  )
}

function Bench({ name, role }) {
  const history = usePoll(() => get(`/benchmarks/${name}/history`), 10000, [name])
  const [vs, setVs] = useState(null)
  const [err, setErr] = useState(null)
  const [running, setRunning] = useState(false)

  const act = async (fn) => {
    setErr(null)
    try {
      await fn()
      history.reload()
    } catch (e) {
      setErr(e)
    }
  }

  const h = history.data
  if (!h) return null
  const names = Object.keys(h.runs[0]?.commands || {})

  return (
    <Card
      title={`Benchmark Suite: ${name}`}
      icon="activity"
      actions={
        <div className="row">
          {can(role, 'agent') && (
            <button
              className="primary"
              disabled={running}
              onClick={async () => {
                setRunning(true)
                await act(() => post(`/benchmarks/${name}/run`))
                setRunning(false)
              }}
            >
              <Icon name="activity" size={14} />
              <span>{running ? 'Profiling ...' : 'Profile on Board'}</span>
            </button>
          )}
          <button onClick={() => act(async () => setVs(await get(`/benchmarks/${name}/vs-baseline`)))}>
            Compare vs Baseline
          </button>
        </div>
      }
    >
      <ErrorBox error={err} />
      <div className="row" style={{ gap: 24, marginBottom: 20 }}>
        {names.map((n) => (
          <div key={n} style={{ background: 'var(--bg-surface-subtle)', padding: '12px 16px', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
            <span style={{ fontSize: 13, fontWeight: 650, display: 'block', marginBottom: 6 }}>{n}</span>
            <Trend runs={h.runs} name={n} />
          </div>
        ))}
      </div>

      {vs && (
        <div style={{ marginBottom: 20, padding: 16, background: 'var(--bg-surface-subtle)', borderRadius: 8, border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <h4 style={{ margin: 0 }}>
              Build #{vs.after.build_id} (Run #{vs.after.run_id}) vs Baseline #{vs.before.run_id}:
            </h4>
            <Badge value={vs.speed} tone={{ faster: 'ok', slower: 'bad', same: 'muted' }[vs.speed]} />
          </div>
          <Table
            rows={Object.entries(vs.commands).map(([n, c]) => ({
              id: n,
              n,
              m: c.device_us || c.host_ms,
              unit: c.device_us ? 'μs' : 'ms',
            }))}
            cols={[
              { key: 'n', label: 'Command' },
              { label: 'Baseline Timing', render: (r) => r.m && `${r.m.before} ${r.unit}` },
              { label: 'Current Timing', render: (r) => r.m && `${r.m.after} ${r.unit}` },
              { label: 'Delta', render: (r) => r.m && `${r.m.change_pct} %` },
              { label: 'Noise Margin', render: (r) => r.m?.noise },
              { label: 'Verdict', render: (r) => <Badge value={r.m?.verdict} /> },
            ]}
          />
        </div>
      )}

      <h4 style={{ margin: '14px 0 8px' }}>Benchmark Run History</h4>
      <Table
        rows={h.runs}
        cols={[
          { key: 'run_id', label: 'Run', render: (r) => <code>#{r.run_id}</code> },
          { label: 'Build', render: (r) => <code>#{r.build_id}</code> },
          ...names.map((n) => ({ label: n, render: (r) => `${r.commands[n]}` })),
          { key: 'throughput_cps', label: 'Throughput (cps)' },
          { label: 'Repeatable', render: (r) => <Badge value={String(r.repeatable)} /> },
          { label: 'Hardware Timer', render: (r) => <Badge value={String(r.device_timing)} /> },
          {
            label: 'Baseline Status',
            render: (r) =>
              r.baseline ? (
                <Badge value="Active Baseline" tone="ok" />
              ) : can(role, 'operator') && r.repeatable ? (
                <button
                  style={{ fontSize: 11.5, padding: '3px 8px' }}
                  onClick={() => act(() => post(`/benchmarks/${name}/baseline`, { run_id: r.run_id }))}
                >
                  Set as Baseline
                </button>
              ) : null,
          },
        ]}
      />
    </Card>
  )
}

export default function Profiling({ role }) {
  const benches = usePoll(() => get('/benchmarks'), 15000)

  return (
    <>
      <PageHeader
        title="Performance Profiling"
        desc="Hardware execution cycle benchmarking, microsecond timer measurement, and regression curves"
        icon="profiling"
        actions={
          <button onClick={benches.reload} title="Refresh Benchmarks">
            <Icon name="refresh" size={14} className={benches.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      {(benches.data || []).map((b) => (
        <Bench key={b.name} name={b.name} role={role} />
      ))}
    </>
  )
}
