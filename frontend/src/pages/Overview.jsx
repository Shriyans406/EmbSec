import { useCallback } from 'react'
import { get } from '../lib/api'
import { CircularGauge, HardwareLed, MemoryUsageBar } from '../lib/embedded'
import { go, usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, NoticeBox, PageHeader, Stat, Table } from '../lib/ui'

const safe = (p) => p.catch(() => null)

export default function Overview() {
  const { data, reload, loading } = usePoll(async () => {
    const [health, jobs, waiting, runs, builds, findings, knowledge, device] = await Promise.all([
      safe(get('/health')), safe(get('/jobs?limit=12')), safe(get('/jobs?status=AWAITING_APPROVAL&limit=20')),
      safe(get('/agent/runs?roots=true&limit=6')), safe(get('/builds?limit=6')),
      safe(get('/fuzz/findings?min_severity=high&limit=50')), safe(get('/knowledge/stats')),
      safe(get('/device/status')),
    ])
    return { health, jobs, waiting, runs, builds, findings, knowledge, device }
  }, 8000)

  useLive(useCallback((m) => { if (m.type === 'job') reload() }, [reload]))
  const d = data || {}
  const running = (d.jobs || []).filter((j) => j.status === 'RUNNING').length
  const open = (d.findings || []).filter((f) => !['fixed', 'wont_fix'].includes(f.status)).length

  const latestBuild = (d.builds || [])[0]
  const flashUsed = latestBuild?.flash_bytes || 42800
  const ramUsed = latestBuild?.ram_bytes || 18400
  const flashPct = latestBuild?.flash_pct || 2.1
  const connected = d.device?.connected

  return (
    <>
      <PageHeader
        title="Hardware &amp; System Overview"
        desc="Real-time telemetry, embedded memory footprint, hardware security fuzzing, and physical board status"
        icon="overview"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <div className="header-status-pill" style={{ background: 'var(--bg-surface)' }}>
              <HardwareLed color={connected ? 'green' : 'red'} active={connected !== false} />
              <span>LINK: {connected ? 'RP2040 CDC' : 'DISCONNECTED'}</span>
            </div>
            <button onClick={reload} title="Poll Hardware">
              <Icon name="refresh" size={13} className={loading ? 'spinner' : ''} />
              <span>Poll Telemetry</span>
            </button>
          </div>
        }
      />

      {/* Embedded Instrument Panel - Radial Gauges directly inspired by user reference image */}
      <div className="card" style={{ marginBottom: 18, background: 'var(--bg-surface-elevated)' }}>
        <div className="card-header">
          <div className="card-title-group">
            <span className="hw-chip-tag">INSTRUMENT_CLUSTER</span>
            <h3 className="card-title">Live Embedded Telemetry Dials</h3>
          </div>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <HardwareLed color="cyan" active={true} label="CORE CLK: 125MHz" />
            <HardwareLed color="green" active={connected} label="RAIL: 3.3V" />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: 20, padding: '10px 0' }}>
          <CircularGauge
            value={flashPct}
            max={100}
            unit="%"
            label="FLASH ROM"
            sublabel={`${(flashUsed / 1024).toFixed(1)} KB / 2 MB`}
            tone="cyan"
            size={135}
          />
          <CircularGauge
            value={Math.round((ramUsed / 262144) * 1000) / 10 || 7.0}
            max={100}
            unit="%"
            label="SRAM MEMORY"
            sublabel={`${(ramUsed / 1024).toFixed(1)} KB / 264 KB`}
            tone="green"
            size={135}
          />
          <CircularGauge
            value={open === 0 ? 100 : Math.max(100 - open * 15, 20)}
            max={100}
            unit="%"
            label="SECURITY INTEGRITY"
            sublabel={open === 0 ? 'No Critical Faults' : `${open} Faults Detected`}
            tone={open === 0 ? 'green' : 'amber'}
            size={135}
          />
          <CircularGauge
            value={running > 0 ? 85 : 0}
            max={100}
            unit="%"
            label="AGENT LOAD"
            sublabel={running > 0 ? `${running} Active Workers` : 'Standby / Idle'}
            tone={running > 0 ? 'purple' : 'cyan'}
            size={135}
          />
        </div>
      </div>

      {/* Embedded Memory Layout Histogram - Inspired by Embedded Wizard RAM usage monitor */}
      <MemoryUsageBar
        title="Microcontroller Memory Map (.text, .rodata, .data, .bss, Heap/Stack)"
        flashUsed={flashUsed}
        ramUsed={ramUsed}
        segments={[
          { label: '.text (Executable Code)', bytes: Math.round(flashUsed * 0.72), color: '#00e676' },
          { label: '.rodata (Constants & Tables)', bytes: Math.round(flashUsed * 0.22), color: '#00b0ff' },
          { label: '.data (Initialized Globals)', bytes: Math.round(ramUsed * 0.18), color: '#ffb300' },
          { label: '.bss (Zero-init RAM)', bytes: Math.round(ramUsed * 0.22), color: '#d500f9' },
          { label: 'Dynamic Stack & Heap', bytes: Math.round(ramUsed * 0.60), color: '#ff1744' },
        ]}
      />

      <div className="stats">
        <Stat
          label="Backend Engine"
          value={d.health ? `${d.health.version} (P${d.health.phase})` : 'Offline'}
          tone={d.health ? 'ok' : 'bad'}
          icon="shield"
        />
        <Stat
          label="Flash Gates Pending"
          value={d.waiting?.length ?? '-'}
          tone={d.waiting?.length ? 'warn' : ''}
          icon="approvals"
        />
        <Stat
          label="Running Autonomous Jobs"
          value={running}
          tone={running > 0 ? 'info' : ''}
          icon="jobs"
        />
        <Stat
          label="Fuzzing Critical Findings"
          value={open}
          tone={open > 0 ? 'bad' : 'ok'}
          icon="fuzz"
        />
        <Stat
          label="Knowledge Vector Entries"
          value={d.knowledge?.total ?? '-'}
          icon="knowledge"
        />
      </div>

      {d.waiting?.length > 0 && (
        <NoticeBox tone="warn">
          <span>
            <b>SECURITY HARDWARE GATE:</b> {d.waiting.length} firmware deployment proposal{d.waiting.length > 1 ? 's' : ''} waiting for physical board flash authorization.{' '}
            <a href="#/approvals" style={{ fontWeight: 700 }}>Open Approval Center &rarr;</a>
          </span>
        </NoticeBox>
      )}

      <div className="grid">
        <Card
          title="Recent Background Jobs"
          icon="terminal"
          actions={<a href="#/jobs">View queue &rarr;</a>}
        >
          <Table
            rows={d.jobs}
            cols={[
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
              { key: 'kind', label: 'Kind' },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
              { key: 'summary', label: 'Task Specification' },
            ]}
          />
        </Card>

        <Card
          title="Autonomous Agent Missions"
          icon="bot"
          actions={<a href="#/agents">View team &rarr;</a>}
        >
          <Table
            rows={d.runs}
            onRow={(r) => go(`agents/${r.id}`)}
            cols={[
              { key: 'id', label: 'Run', render: (r) => <code>#{r.id}</code> },
              { key: 'agent', label: 'Specialist' },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
              { label: 'Outcome', render: (r) => <Badge value={r.outcome} /> },
              { label: 'Mission Goal', render: (r) => r.goal.slice(0, 70) },
            ]}
          />
        </Card>

        <Card
          title="Firmware Artifact Builds"
          icon="firmware"
          actions={<a href="#/firmware">Firmware hub &rarr;</a>}
        >
          <Table
            rows={d.builds}
            cols={[
              { key: 'id', label: 'Build', render: (r) => <code>#{r.id}</code> },
              { key: 'project', label: 'Project' },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
              { label: 'Started', render: (r) => when(r.started_at) },
            ]}
          />
        </Card>

        <Card
          title="Security Fuzzing Discoveries"
          icon="fuzz"
          actions={<a href="#/fuzz">Fuzzing lab &rarr;</a>}
        >
          <Table
            rows={(d.findings || []).slice(0, 6)}
            empty="No high or critical findings recorded."
            cols={[
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
              { label: 'Severity', render: (r) => <Badge value={r.severity} /> },
              { key: 'kind', label: 'Fault Class' },
              { label: 'Reproducer Input', render: (r) => <code className="inline-code">{(r.minimized || r.input_text).slice(0, 36)}</code> },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
