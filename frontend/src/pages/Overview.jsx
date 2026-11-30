import { useCallback } from 'react'
import { get } from '../lib/api'
import { go, usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, NoticeBox, PageHeader, Stat, Table } from '../lib/ui'

const safe = (p) => p.catch(() => null)

export default function Overview() {
  const { data, reload, loading } = usePoll(async () => {
    const [health, jobs, waiting, runs, builds, findings, knowledge] = await Promise.all([
      safe(get('/health')), safe(get('/jobs?limit=12')), safe(get('/jobs?status=AWAITING_APPROVAL&limit=20')),
      safe(get('/agent/runs?roots=true&limit=6')), safe(get('/builds?limit=6')),
      safe(get('/fuzz/findings?min_severity=high&limit=50')), safe(get('/knowledge/stats')),
    ])
    return { health, jobs, waiting, runs, builds, findings, knowledge }
  }, 10000)

  useLive(useCallback((m) => { if (m.type === 'job') reload() }, [reload]))
  const d = data || {}
  const running = (d.jobs || []).filter((j) => j.status === 'RUNNING').length
  const open = (d.findings || []).filter((f) => !['fixed', 'wont_fix'].includes(f.status)).length

  return (
    <>
      <PageHeader
        title="System Overview"
        desc="Unified telemetry for embedded security verification, autonomous agent runs, and firmware lifecycle"
        icon="overview"
        actions={
          <button onClick={reload} title="Refresh Telemetry">
            <Icon name="refresh" size={14} className={loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="stats">
        <Stat
          label="Backend Engine"
          value={d.health ? `${d.health.version} (P${d.health.phase})` : 'Offline'}
          tone={d.health ? 'ok' : 'bad'}
          icon="shield"
        />
        <Stat
          label="Awaiting Approval"
          value={d.waiting?.length ?? '-'}
          tone={d.waiting?.length ? 'warn' : ''}
          icon="approvals"
        />
        <Stat
          label="Running Jobs"
          value={running}
          tone={running > 0 ? 'info' : ''}
          icon="jobs"
        />
        <Stat
          label="High/Critical Findings"
          value={open}
          tone={open > 0 ? 'bad' : 'ok'}
          icon="fuzz"
        />
        <Stat
          label="Knowledge Entries"
          value={d.knowledge?.total ?? '-'}
          icon="knowledge"
        />
      </div>

      {d.waiting?.length > 0 && (
        <NoticeBox tone="warn">
          <span>
            <b>{d.waiting.length} security authorization proposal{d.waiting.length > 1 ? 's' : ''}</b> waiting for operator verification.{' '}
            <a href="#/approvals" style={{ fontWeight: 600 }}>Open Approval Center &rarr;</a>
          </span>
        </NoticeBox>
      )}

      <div className="grid">
        <Card
          title="Recent Background Jobs"
          icon="terminal"
          actions={<a href="#/jobs">View all &rarr;</a>}
        >
          <Table
            rows={d.jobs}
            cols={[
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
              { key: 'kind', label: 'Kind' },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
              { key: 'summary', label: 'Summary' },
            ]}
          />
        </Card>

        <Card
          title="Autonomous Agent Runs"
          icon="bot"
          actions={<a href="#/agents">View agents &rarr;</a>}
        >
          <Table
            rows={d.runs}
            onRow={(r) => go(`agents/${r.id}`)}
            cols={[
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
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
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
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
              { key: 'kind', label: 'Vulnerability' },
              { label: 'Reproducer Input', render: (r) => <code className="inline-code">{(r.minimized || r.input_text).slice(0, 40)}</code> },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
