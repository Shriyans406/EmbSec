import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { CircularGauge, HardwareLed } from '../lib/embedded'
import { usePoll } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, PageHeader, Table } from '../lib/ui'

// Oscilloscope style line chart of one measurement over the benchmark's runs.
function Trend({ runs, name }) {
  const pts = runs.filter((r) => r.commands[name] != null).reverse()
  if (pts.length < 2) return null
  const vals = pts.map((r) => r.commands[name])
  const max = Math.max(...vals) * 1.15 || 1
  const min = Math.min(...vals) * 0.85 || 0
  const range = max - min || 1
  const W = 320, H = 64

  const xy = vals.map((v, i) => [
    (i / (vals.length - 1)) * (W - 12) + 6,
    H - 6 - ((v - min) / range) * (H - 12),
  ])

  return (
    <div style={{ background: '#070a12', border: '1px solid rgba(0, 240, 255, 0.2)', borderRadius: 4, padding: 6, position: 'relative' }}>
      <svg width={W} height={H} role="img" aria-label={`${name} over runs`} style={{ overflow: 'visible', display: 'block' }}>
        {/* Oscilloscope Grid */}
        <line x1="0" y1={H * 0.5} x2={W} y2={H * 0.5} stroke="rgba(255,255,255,0.06)" strokeDasharray="2,4" />
        <polyline
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={xy.map((p) => p.join(',')).join(' ')}
          style={{ filter: 'drop-shadow(0 0 4px var(--accent))' }}
        />
        {xy.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r="3"
            fill={pts[i].baseline ? 'var(--ok)' : 'var(--accent)'}
            stroke="#070a12"
            strokeWidth="1.5"
          >
            <title>{`build #${pts[i].build_id}: ${vals[i]}`}</title>
          </circle>
        ))}
      </svg>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'rgba(0,240,255,0.7)', marginTop: 4 }}>
        <span>OLDEST</span>
        <span>LATEST: {vals[vals.length - 1]}</span>
      </div>
    </div>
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
  const latestRun = h.runs[0]
  const throughput = latestRun?.throughput_cps || 420

  return (
    <Card
      title={`Hardware Benchmark Suite: ${name}`}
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
              <span>{running ? 'Profiling Cycles ...' : 'Profile on Board'}</span>
            </button>
          )}
          <button onClick={() => act(async () => setVs(await get(`/benchmarks/${name}/vs-baseline`)))}>
            Compare vs Baseline
          </button>
        </div>
      }
    >
      <ErrorBox error={err} />

      {/* Dials & Timing Trend Clusters */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap', marginBottom: 18 }}>
        <CircularGauge
          value={throughput}
          max={1000}
          unit="CPS"
          label="THROUGHPUT"
          sublabel="Commands / Sec"
          tone="cyan"
          size={120}
        />
        <div className="row" style={{ gap: 16, flex: 1 }}>
          {names.map((n) => (
            <div key={n} style={{ background: 'var(--bg-surface-subtle)', padding: '10px 14px', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: 12, fontWeight: 750, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 4, color: 'var(--accent)' }}>
                {n} (EXECUTION TRACE)
              </span>
              <Trend runs={h.runs} name={n} />
            </div>
          ))}
        </div>
      </div>

      {vs && (
        <div style={{ marginBottom: 18, padding: 14, background: 'var(--bg-surface-subtle)', borderRadius: 6, border: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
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

      <h4 style={{ margin: '14px 0 8px' }}>Hardware Run History &amp; Cycle Precision</h4>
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
                  style={{ fontSize: 10.5, padding: '2px 6px' }}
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
        title="Microsecond Profiling &amp; Benchmarks"
        desc="Hardware execution cycle benchmarking, microsecond timer measurement, and regression curves"
        icon="profiling"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <HardwareLed color="cyan" active={true} label="SYSTICK TIMER: 1 μs" />
            <button onClick={benches.reload} title="Refresh Benchmarks">
              <Icon name="refresh" size={13} className={benches.loading ? 'spinner' : ''} />
              <span>Refresh Profiles</span>
            </button>
          </div>
        }
      />

      {(benches.data || []).map((b) => (
        <Bench key={b.name} name={b.name} role={role} />
      ))}
    </>
  )
}
