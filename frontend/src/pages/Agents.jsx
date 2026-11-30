import { useCallback, useState } from 'react'
import { can, get, post } from '../lib/api'
import { go, usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, ErrorBox, Field, Json, NoticeBox, PageHeader, Table } from '../lib/ui'

function StartRun({ onStarted }) {
  const [goal, setGoal] = useState('')
  const [mode, setMode] = useState('team')
  const [project, setProject] = useState('')
  const [err, setErr] = useState(null)
  const [starting, setStarting] = useState(false)

  const start = async () => {
    setErr(null)
    setStarting(true)
    try {
      const r = mode === 'team'
        ? await post('/agent/team', { goal })
        : await post('/agent/runs', { goal, agent: mode, project: project || undefined })
      onStarted(r.id)
    } catch (e) {
      setErr(e)
    } finally {
      setStarting(false)
    }
  }

  return (
    <Card title="Dispatch Autonomous Agent Mission" icon="bot">
      <div className="form">
        <Field
          label="Mission Requirement (Plain English Specification)"
          hint="Describe the exact functionality, security patch, or performance goal for the agent."
        >
          <textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Add an APP TEMP_F command to calc2 that answers in Fahrenheit and handles invalid parameters"
            rows={3}
          />
        </Field>

        <div className="row" style={{ alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span className="field-label">Specialist Assignment</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              aria-label="who works on it"
              style={{ width: 'auto', minWidth: 240 }}
            >
              <option value="team">Autonomous Engineering Swarm (Supervisor + Specialists)</option>
              {['lab', 'firmware', 'build', 'security', 'performance', 'verification', 'debugger']
                .map((a) => <option key={a} value={a}>{a.toUpperCase()} Specialist Alone</option>)}
            </select>
          </div>

          {mode !== 'team' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="field-label">Project Scope</span>
              <input
                placeholder="project (optional)"
                value={project}
                onChange={(e) => setProject(e.target.value)}
                style={{ width: 180 }}
              />
            </div>
          )}

          <button
            className="primary"
            disabled={goal.trim().length < 5 || starting}
            onClick={start}
          >
            <Icon name="sparkles" size={16} />
            <span>{starting ? 'Dispatching ...' : 'Launch Mission'}</span>
          </button>
        </div>

        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
          Security Principle: Autonomous agents operate with strictly scoped capabilities. They can write code, run builds, and propose hardware flashes, but physical hardware deployments always require operator authorization.
        </p>

        <ErrorBox error={err} />
      </div>
    </Card>
  )
}

function RunDetail({ id, role }) {
  const run = usePoll(() => get(`/agent/runs/${id}`), 4000, [id])
  const steps = usePoll(() => get(`/agent/runs/${id}/steps`), 4000, [id])
  const tree = usePoll(() => get(`/agent/runs/${id}/tree`), 6000, [id])
  const [err, setErr] = useState(null)

  const act = async (what) => {
    setErr(null)
    try {
      await post(`/agent/runs/${id}/${what}`)
      run.reload()
    } catch (e) {
      setErr(e)
    }
  }

  const r = run.data
  if (!r) return <p className="muted">Loading mission telemetry for Run #{id} ...</p>

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <a href="#/agents" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span>&larr; Back to all agent runs</span>
        </a>
      </div>

      <Card
        title={`Mission Run #${r.id} - ${r.agent.toUpperCase()}`}
        icon="bot"
        actions={
          <div className="row">
            <Badge value={r.status} />
            <Badge value={r.outcome} />
            {can(role, 'agent') && r.status === 'WAITING_APPROVAL' && (
              <button className="primary" onClick={() => act('resume')}>Resume Mission</button>
            )}
            {can(role, 'agent') && !['FINISHED', 'FAILED', 'STOPPED'].includes(r.status) && (
              <button onClick={() => act('stop')}>Halt Mission</button>
            )}
          </div>
        }
      >
        <p style={{ fontSize: 15, fontWeight: 550, margin: '0 0 10px' }}>{r.goal}</p>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 14, fontSize: 12.5 }} className="muted">
          <span>Steps: <b>{r.steps} / {r.max_steps}</b></span>
          <span>Tokens: <b>{r.usage?.total ?? 0}</b> across <b>{r.usage?.calls ?? 0}</b> model calls</span>
          <span>Started: <b>{when(r.created_at)}</b></span>
        </div>

        {r.status === 'WAITING_APPROVAL' && (
          <NoticeBox tone="warn">
            <span>
              Mission suspended waiting for operator approval on proposal <b>#{r.pending_job_id}</b>.{' '}
              <a href="#/approvals" style={{ fontWeight: 600 }}>Authorize in Approval Center &rarr;</a>
            </span>
          </NoticeBox>
        )}

        <ErrorBox error={err} />
        {r.error && <NoticeBox tone="bad">{r.error}</NoticeBox>}
        {r.report && (
          <div style={{ marginTop: 14 }}>
            <h4 style={{ margin: '0 0 8px' }}>Mission Synthesis Report</h4>
            <Json value={r.report} />
          </div>
        )}
      </Card>

      {tree.data?.children?.length > 0 && (
        <Card title="Specialist Team Roster & Tasks" icon="agents">
          <Table
            rows={tree.data.children}
            cols={[
              { key: 'id', label: 'ID', render: (c) => <code>#{c.id}</code> },
              { key: 'agent', label: 'Specialist', render: (c) => <b>{c.agent}</b> },
              { label: 'Status', render: (c) => <Badge value={c.status} /> },
              { label: 'Outcome', render: (c) => <Badge value={c.outcome} /> },
              { label: 'Verdict', render: (c) => <Badge value={c.report?.verdict} /> },
              { label: 'Delegated Task', render: (c) => c.task.slice(0, 90) },
              { key: 'tokens', label: 'Token Usage' },
            ]}
          />
        </Card>
      )}

      <Card title="Execution Trace Steps" icon="terminal">
        <Table
          rows={steps.data?.steps}
          cols={[
            { label: 'Time', render: (s) => s.ts.slice(11, 19) },
            { key: 'kind', label: 'Action Kind' },
            { key: 'name', label: 'Target / Tool' },
            { label: 'Result', render: (s) => (s.ok === null ? '' : <Badge value={String(s.ok)} />) },
            { label: 'Telemetry / Payload', render: (s) => <code className="inline-code">{JSON.stringify(s.detail).slice(0, 160)}</code> },
          ]}
        />
      </Card>
    </>
  )
}

export default function Agents({ role, params }) {
  const id = params?.[0]
  const runs = usePoll(() => get('/agent/runs?roots=true&limit=30'), 10000)
  const status = usePoll(() => get('/agent/status'), 0)
  const reloadRuns = runs.reload

  useLive(useCallback((m) => {
    if (m.type === 'job' && m.job?.kind?.startsWith('agent')) reloadRuns()
  }, [reloadRuns]))

  if (id) return <RunDetail id={id} role={role} />

  return (
    <>
      <PageHeader
        title="Autonomous Engineering Agents"
        desc="Specialist LLM agents for automated firmware authoring, root-cause triage, and on-board verification"
        icon="agents"
        actions={
          <button onClick={() => { runs.reload(); status.reload() }} title="Refresh Runs">
            <Icon name="refresh" size={14} className={runs.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      {status.data && !status.data.configured && (
        <NoticeBox tone="bad">
          <span>AI Model Configuration Warning: GEMINI_API_KEY is not configured in the backend environment. Agent runs will fail to generate completions.</span>
        </NoticeBox>
      )}

      {can(role, 'agent') && <StartRun onStarted={(rid) => go(`agents/${rid}`)} />}

      <Card
        title="Agent Execution History"
        icon="history"
        actions={
          status.data && (
            <span className="muted" style={{ fontSize: 12 }}>
              Model: <b>{status.data.model}</b> &bull; {status.data.usage?.total ?? 0} tokens consumed
            </span>
          )
        }
      >
        <Table
          rows={runs.data}
          onRow={(r) => go(`agents/${r.id}`)}
          cols={[
            { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
            { key: 'agent', label: 'Specialist' },
            { label: 'Status', render: (r) => <Badge value={r.status} /> },
            { label: 'Outcome', render: (r) => <Badge value={r.outcome} /> },
            { label: 'Mission Goal', render: (r) => r.goal.slice(0, 90) },
            { key: 'tokens', label: 'Tokens' },
            { label: 'Timestamp', render: (r) => when(r.created_at) },
          ]}
        />
      </Card>
    </>
  )
}
