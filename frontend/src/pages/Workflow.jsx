/* oxlint-disable react/only-export-components */
// Shared workflow runner for Pipelines, Remediations, and Optimisations.
import { useCallback, useState } from 'react'
import { can, get, getText, post } from '../lib/api'
import { go, usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, Diff, ErrorBox, Markdown, NoticeBox, PageHeader, Table } from '../lib/ui'

function Detail({ kind, id, role }) {
  const item = usePoll(() => get(`/${kind.api}/${id}`), 4000, [id])
  const events = usePoll(() => get(`/${kind.api}/${id}/events`), 4000, [id])
  const [tab, setTab] = useState('events')
  const [report, setReport] = useState(null)
  const [err, setErr] = useState(null)
  const x = item.data

  const act = async (what) => {
    setErr(null)
    try {
      await post(`/${kind.api}/${id}/${what}`)
      item.reload()
    } catch (e) {
      setErr(e)
    }
  }

  const showReport = async () => {
    setTab('report')
    try {
      setReport(await getText(`/${kind.api}/${id}/report`))
    } catch (e) {
      setReport(`(${e.message})`)
    }
  }

  if (!x) return <p className="muted">Loading {kind.one} #{id} execution telemetry ...</p>
  const finished = ['FINISHED', 'FAILED', 'STOPPED'].includes(x.status)

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <a href={`#/${kind.path}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span>&larr; Back to all {kind.many}</span>
        </a>
      </div>

      <Card
        title={`${kind.one} #${x.id}`}
        icon={kind.path === 'pipelines' ? 'git-branch' : kind.path === 'remediations' ? 'wrench' : 'zap'}
        actions={
          <div className="row">
            <Badge value={x.status} />
            <Badge value={x.outcome} />
            <span className="muted" style={{ fontSize: 12 }}>Stage: <b>{x.stage}</b></span>
            {can(role, 'agent') && x.status === 'WAITING_APPROVAL' && (
              <button className="primary" onClick={() => act('resume')}>Resume Workflow</button>
            )}
            {can(role, 'agent') && !finished && (
              <button onClick={() => act('stop')}>Halt Workflow</button>
            )}
          </div>
        }
      >
        <p style={{ fontSize: 15, fontWeight: 550, margin: '0 0 12px' }}>{kind.describe(x)}</p>

        {x.status === 'WAITING_APPROVAL' && (
          <NoticeBox tone="warn">
            <span>
              Workflow paused waiting for operator authorization.{' '}
              <a href="#/approvals" style={{ fontWeight: 600 }}>Review in Approval Center &rarr;</a>
            </span>
          </NoticeBox>
        )}

        {x.error && <NoticeBox tone="bad">{x.error}</NoticeBox>}
        <ErrorBox error={err} />

        <div className="tabs" style={{ marginTop: 14 }}>
          <button className={tab === 'events' ? 'on' : ''} onClick={() => setTab('events')}>
            Timeline Events
          </button>
          {kind.diff && (
            <button className={tab === 'diff' ? 'on' : ''} onClick={() => setTab('diff')}>
              Unified Diff
            </button>
          )}
          <button className={tab === 'report' ? 'on' : ''} disabled={!finished} onClick={showReport}>
            Generated Report
          </button>
        </div>

        {tab === 'events' && (
          <Table
            rows={events.data?.events}
            cols={[
              { label: 'Time', render: (e) => e.ts.slice(11, 19) },
              { key: 'stage', label: 'Pipeline Stage' },
              {
                label: 'Result',
                render: (e) => (
                  <Badge
                    value={e.kind}
                    tone={{ done: 'ok', failed: 'bad', warning: 'warn', waiting: 'warn', fix: 'info' }[e.kind]}
                  />
                ),
              },
              { key: 'message', label: 'Telemetry Message' },
            ]}
          />
        )}
        {tab === 'diff' && <Diff text={x.diff_text} />}
        {tab === 'report' && <Markdown text={report} />}
      </Card>
    </>
  )
}

// oxlint-disable-next-line react/only-export-components
export function workflowPage(kind) {
  return function WorkflowPage({ role, params }) {
    const id = params?.[0]
    const list = usePoll(() => get(`/${kind.api}?limit=30`), 10000)
    const [form, setForm] = useState(kind.initial)
    const [err, setErr] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const reloadList = list.reload

    useLive(useCallback((m) => {
      if (m.type === 'job' && m.job?.kind === kind.job) reloadList()
    }, [reloadList]))

    if (id) return <Detail kind={kind} id={id} role={role} />

    const start = async () => {
      setErr(null)
      setSubmitting(true)
      try {
        const r = await post(`/${kind.api}`, kind.body(form))
        go(`${kind.path}/${r.id}`)
      } catch (e) {
        setErr(e)
      } finally {
        setSubmitting(false)
      }
    }

    return (
      <>
        <PageHeader
          title={kind.title}
          desc={kind.intro}
          icon={kind.path === 'pipelines' ? 'git-branch' : kind.path === 'remediations' ? 'wrench' : 'zap'}
          actions={
            <button onClick={list.reload} title="Refresh Workflows">
              <Icon name="refresh" size={14} className={list.loading ? 'spinner' : ''} />
              <span>Refresh</span>
            </button>
          }
        />

        {can(role, 'agent') && (
          <Card title={`Initialize ${kind.one}`} icon="sparkles">
            <div className="form">
              {kind.fields(form, setForm)}
              <div className="row" style={{ marginTop: 6 }}>
                <button className="primary" onClick={start} disabled={submitting}>
                  <Icon name="sparkles" size={16} />
                  <span>{submitting ? 'Initializing ...' : `Launch ${kind.one}`}</span>
                </button>
              </div>
              <ErrorBox error={err} />
            </div>
          </Card>
        )}

        <Card title={`Historical ${kind.many}`} icon="history">
          <Table
            rows={list.data}
            onRow={(r) => go(`${kind.path}/${r.id}`)}
            cols={[
              { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
              { label: 'Status', render: (r) => <Badge value={r.status} /> },
              { label: 'Outcome', render: (r) => <Badge value={r.outcome} /> },
              { key: 'stage', label: 'Current Stage' },
              { label: 'Objective', render: (r) => kind.describe(r).slice(0, 100) },
              { label: 'Created At', render: (r) => when(r.created_at) },
            ]}
          />
        </Card>
      </>
    )
  }
}
