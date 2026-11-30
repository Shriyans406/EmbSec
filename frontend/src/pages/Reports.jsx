import { useState } from 'react'
import { API_BASE, can, get, post, session } from '../lib/api'
import { usePoll } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, Markdown, PageHeader, Table } from '../lib/ui'

const KINDS = [
  { kind: 'pipeline', list: '/pipelines?limit=30', label: (x) => `#${x.id} ${x.project || ''} ${x.outcome || x.status}` },
  { kind: 'remediation', list: '/remediations?limit=30', label: (x) => `#${x.id} Finding ${x.finding_id} ${x.outcome || x.status}` },
  { kind: 'optimisation', list: '/optimizations?limit=30', label: (x) => `#${x.id} ${x.project} ${x.outcome || x.status}` },
  { kind: 'agent_run', list: '/agent/runs?roots=true&limit=30', label: (x) => `#${x.id} ${x.agent}: ${x.goal.slice(0, 50)}` },
  { kind: 'fuzz_campaign', list: '/fuzz/campaigns?limit=30', label: (x) => `#${x.id} ${x.project || 'harness'} ${x.status}` },
]

async function download(path, name) {
  const res = await fetch(API_BASE + path, { headers: { Authorization: `Bearer ${session()?.token}` } })
  if (!res.ok) throw new Error(`Download failed (${res.status})`)
  const url = URL.createObjectURL(await res.blob())
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export default function Reports({ role }) {
  const [k, setK] = useState(KINDS[0])
  const [id, setId] = useState('')
  const [view, setView] = useState(null)
  const [err, setErr] = useState(null)
  const [loadingAction, setLoadingAction] = useState(false)

  const list = usePoll(() => get(k.list), 0, [k.kind])
  const saved = usePoll(() => get('/records/saved'), 0)
  const base = `/records/${k.kind}/${id}`

  const run = async (fn) => {
    setErr(null)
    setLoadingAction(true)
    try {
      await fn()
    } catch (e) {
      setErr(e)
    } finally {
      setLoadingAction(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Audit Reports &amp; Evidence Records"
        desc="Cryptographically verifiable task dossiers: agent actions, model calls, execution logs, builds, test outcomes, and approval signatures"
        icon="reports"
        actions={
          <button onClick={() => { list.reload(); saved.reload() }} title="Refresh Records">
            <Icon name="refresh" size={14} className={list.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      <Card title="Inspect Mission Artifact Dossier" icon="file-text">
        <div className="row" style={{ alignItems: 'center', gap: 10 }}>
          <select
            value={k.kind}
            onChange={(e) => {
              setK(KINDS.find((x) => x.kind === e.target.value))
              setId('')
              setView(null)
            }}
            style={{ width: 'auto' }}
            aria-label="kind of task"
          >
            {KINDS.map((x) => (
              <option key={x.kind} value={x.kind}>
                {x.kind.replace('_', ' ').toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={id}
            onChange={(e) => {
              setId(e.target.value)
              setView(null)
            }}
            style={{ width: 'auto', minWidth: 260 }}
            aria-label="task selector"
          >
            <option value="">Select task record ...</option>
            {(list.data || []).map((x) => (
              <option key={x.id} value={x.id}>
                {k.label(x)}
              </option>
            ))}
          </select>

          <button
            disabled={!id || loadingAction}
            onClick={() => run(async () => setView({ type: 'verify', data: await get(`${base}/verify`) }))}
          >
            <Icon name="shield-check" size={14} />
            <span>Verify Evidence</span>
          </button>

          <button
            disabled={!id || loadingAction}
            onClick={() => run(async () => setView({ type: 'replay', data: await get(`${base}/replay`) }))}
          >
            <Icon name="history" size={14} />
            <span>Replay Timeline</span>
          </button>

          <button
            disabled={!id || loadingAction}
            onClick={() =>
              run(async () =>
                setView({
                  type: 'md',
                  data: await (
                    await fetch(API_BASE + `${base}/report?format=md`, {
                      headers: { Authorization: `Bearer ${session()?.token}` },
                    })
                  ).text(),
                })
              )
            }
          >
            <Icon name="file-text" size={14} />
            <span>View Report</span>
          </button>

          <button
            disabled={!id || loadingAction}
            onClick={() => run(() => download(`${base}/report?format=pdf`, `${k.kind}-${id}.pdf`))}
          >
            PDF Export
          </button>

          <button
            disabled={!id || loadingAction}
            onClick={() => run(() => download(`${base}/report?format=json`, `${k.kind}-${id}.json`))}
          >
            JSON Export
          </button>

          {can(role, 'agent') && (
            <button
              className="primary"
              disabled={!id || loadingAction}
              onClick={() =>
                run(async () => {
                  await post(`${base}/save`)
                  saved.reload()
                })
              }
            >
              Archive Dossier
            </button>
          )}
        </div>

        <ErrorBox error={err} />
      </Card>

      {view?.type === 'verify' && (
        <Card
          title={`Evidence Integrity Verification: ${view.data.ok ? 'Verified Authentic' : 'Integrity Failure'}`}
          icon="shield-check"
          actions={<Badge value={view.data.ok ? 'PASS' : 'FAIL'} tone={view.data.ok ? 'ok' : 'bad'} />}
        >
          <Table
            rows={view.data.checks}
            cols={[
              { key: 'check', label: 'Integrity Check' },
              {
                label: 'Result',
                render: (c) => (
                  <Badge
                    value={c.status}
                    tone={{ PASS: 'ok', FAIL: 'bad', WARN: 'warn' }[c.status]}
                  />
                ),
              },
              { key: 'detail', label: 'Cryptographic Detail' },
            ]}
          />
        </Card>
      )}

      {view?.type === 'replay' && (
        <Card title={`Execution Replay Timeline (${view.data.events.length} Events)`} icon="history">
          <Table
            rows={view.data.events.map((e, i) => ({ id: i, ...e }))}
            cols={[
              { label: 'Timestamp', render: (e) => e.ts.slice(0, 19).replace('T', ' ') },
              { key: 'source', label: 'Event Source' },
              { key: 'what', label: 'Event Description' },
            ]}
          />
        </Card>
      )}

      {view?.type === 'md' && (
        <Card title="Task Synthesis Report" icon="file-text">
          <Markdown text={view.data} />
        </Card>
      )}

      <Card title="Archived Compliance Dossiers" icon="book">
        <Table
          rows={(saved.data || []).map((s) => ({ id: s.name, ...s }))}
          empty="No archived records saved yet."
          cols={[
            { key: 'name', label: 'Archived File', render: (s) => <code>{s.name}</code> },
            { key: 'bytes', label: 'Size (Bytes)' },
            {
              label: 'Actions',
              render: (s) => (
                <button
                  style={{ fontSize: 11.5, padding: '3px 8px' }}
                  onClick={() =>
                    run(async () =>
                      setView({ type: 'verify', data: await get(`/records/saved/${s.name}/verify`) })
                    )
                  }
                >
                  Verify Signature
                </button>
              ),
            },
          ]}
        />
      </Card>
    </>
  )
}
