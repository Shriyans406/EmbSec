import { useCallback, useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, ErrorBox, PageHeader, Table } from '../lib/ui'

// The job's log: everything so far from the API, then new lines as they arrive on the live feed.
export function JobLogs({ jobId }) {
  const { data } = usePoll(() => get(`/jobs/${jobId}/logs?after=0`), 0, [jobId])
  const [extra, setExtra] = useState([])
  const onMsg = useCallback((m) => {
    if (m.type === 'log' && m.job_id === jobId) setExtra((x) => [...x, { n: m.n, ts: m.ts, text: m.text }])
  }, [jobId])
  useLive(onMsg)
  const seen = new Set((data?.lines || []).map((l) => l.n))
  const lines = [...(data?.lines || []), ...extra.filter((l) => !seen.has(l.n))]

  return (
    <pre className="log">
      {lines.map((l) => `${l.ts.slice(11, 19)}  ${l.text}`).join('\n') || 'Awaiting live stream logs ...'}
    </pre>
  )
}

export default function Jobs({ role }) {
  const [status, setStatus] = useState('')
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState(null)
  const { data, reload, loading } = usePoll(
    () => get(`/jobs?limit=50${status ? `&status=${status}` : ''}`),
    15000,
    [status]
  )
  useLive(useCallback((m) => { if (m.type === 'job') reload() }, [reload]))

  const cancel = async (id) => {
    try {
      await post(`/jobs/${id}/cancel`)
      reload()
    } catch (e) {
      setErr(e)
    }
  }

  return (
    <>
      <PageHeader
        title="Background Execution Jobs"
        desc="Asynchronous task queues, long-running agent pipelines, build jobs, and streaming output logs"
        icon="jobs"
        actions={
          <button onClick={reload} title="Refresh Jobs">
            <Icon name="refresh" size={14} className={loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      <Card
        title="Execution Queue"
        icon="terminal"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <span className="muted" style={{ fontSize: 12 }}>Filter:</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="filter by status"
            >
              <option value="">All Statuses</option>
              {['AWAITING_APPROVAL', 'QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'REJECTED', 'EXPIRED', 'CANCELLED']
                .map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        }
      >
        <ErrorBox error={err} />
        <Table
          rows={data}
          onRow={(r) => setOpen(open === r.id ? null : r.id)}
          cols={[
            { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
            { key: 'kind', label: 'Task Kind' },
            { label: 'Status', render: (r) => <Badge value={r.status} /> },
            { key: 'summary', label: 'Task Summary' },
            { key: 'requested_by', label: 'Initiator' },
            { label: 'Created', render: (r) => when(r.created_at) },
            {
              label: '',
              render: (r) =>
                can(role, 'agent') && ['QUEUED', 'AWAITING_APPROVAL'].includes(r.status) ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      cancel(r.id)
                    }}
                    style={{ fontSize: 11.5, padding: '3px 8px' }}
                  >
                    Cancel
                  </button>
                ) : null,
            },
          ]}
        />
      </Card>

      {open && (
        <Card title={`Job #${open} Live Execution Telemetry`} icon="terminal">
          <JobLogs jobId={open} />
        </Card>
      )}
    </>
  )
}
