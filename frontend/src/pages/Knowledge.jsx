import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, Field, PageHeader, Table } from '../lib/ui'

export default function Knowledge({ role }) {
  const stats = usePoll(() => get('/knowledge/stats'), 30000)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [hits, setHits] = useState(null)
  const [open, setOpen] = useState(null)
  const [project, setProject] = useState('')
  const [err, setErr] = useState(null)
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)

  const timeline = usePoll(
    () => (project ? get(`/projects/${project}/timeline?limit=100`) : Promise.resolve(null)),
    0,
    [project]
  )
  const [dec, setDec] = useState({ title: '', context: '', decision: '', consequences: '', project: '' })

  const search = async (e) => {
    e.preventDefault()
    setErr(null)
    setSearching(true)
    try {
      setHits(await get(`/knowledge/search?q=${encodeURIComponent(q)}${kind ? `&kind=${kind}` : ''}&limit=30`))
    } catch (ex) {
      setErr(ex)
    } finally {
      setSearching(false)
    }
  }

  const save = async () => {
    setErr(null)
    setSaving(true)
    try {
      await post('/knowledge/decisions', { ...dec, project: dec.project || undefined })
      setDec({ title: '', context: '', decision: '', consequences: '', project: '' })
      stats.reload()
    } catch (ex) {
      setErr(ex)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Knowledge Base &amp; Memory"
        desc="Institutional memory registry: minimized bug seeds, patch roots, benchmarks, decisions, and past test outcomes"
        icon="knowledge"
        badge={stats.data && <span className="nav-badge-alert" style={{ background: 'var(--accent)' }}>{stats.data.total} Entries</span>}
        actions={
          <button onClick={stats.reload} title="Refresh Knowledge">
            <Icon name="refresh" size={14} className={stats.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      <Card title="Search Knowledge Index" icon="search">
        <form className="row" onSubmit={search}>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search keywords, e.g. division by zero hang, buffer overflow, flash size limit"
            style={{ flex: 1 }}
            aria-label="search query"
          />
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            style={{ width: 'auto' }}
            aria-label="knowledge kind filter"
          >
            <option value="">All Categories</option>
            {(stats.data?.kinds || []).map((k) => <option key={k}>{k}</option>)}
          </select>
          <button className="primary" disabled={q.trim().length < 2 || searching}>
            <Icon name="search" size={14} />
            <span>{searching ? 'Querying ...' : 'Search Memory'}</span>
          </button>
        </form>

        <ErrorBox error={err} />

        {hits && (
          <div style={{ marginTop: 16 }}>
            <Table
              rows={hits}
              onRow={(h) => setOpen(open?.id === h.id ? null : h)}
              empty="No matching knowledge entries found in vector index."
              cols={[
                { label: 'Category', render: (h) => <Badge value={h.kind} tone="info" /> },
                { key: 'title', label: 'Entry Title' },
                { key: 'project', label: 'Project' },
                { label: 'Build', render: (h) => (h.build_id ? <code>#{h.build_id}</code> : '-') },
                { label: 'Context Snippet', render: (h) => <span className="muted">{h.snippet}</span> },
                { key: 'score', label: 'Relevance Score' },
              ]}
            />
          </div>
        )}

        {open && (
          <div style={{ marginTop: 14 }}>
            <pre style={{ maxHeight: 300, overflow: 'auto' }}>
              <code>{`${open.body}\n\nProvenance: ${open.source_type} #${open.source_id} - ${when(open.created_at)}`}</code>
            </pre>
          </div>
        )}
      </Card>

      <div className="grid">
        <Card
          title="Project Evolution Timeline"
          icon="history"
          actions={
            <input
              placeholder="Filter project (e.g. calc2)"
              value={project}
              onChange={(e) => setProject(e.target.value)}
              style={{ width: 180 }}
            />
          }
        >
          <Table
            rows={project ? timeline.data : []}
            empty="Enter a project name above to view its historical evolution timeline."
            cols={[
              { label: 'Timestamp', render: (e) => when(e.ts) },
              { key: 'type', label: 'Event Type' },
              { key: 'summary', label: 'Summary' },
            ]}
          />
        </Card>

        {can(role, 'agent') && (
          <Card title="Record Architectural Decision" icon="book">
            <div className="form">
              <Field label="Decision Title">
                <input
                  placeholder="e.g. Limit UART buffer to 128 bytes on RP2040"
                  value={dec.title}
                  onChange={(e) => setDec({ ...dec, title: e.target.value })}
                />
              </Field>
              <div className="row">
                <Field label="Project Scope (optional)">
                  <input
                    placeholder="e.g. calc2"
                    value={dec.project}
                    onChange={(e) => setDec({ ...dec, project: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Context &amp; Driver">
                <textarea
                  placeholder="Why is this decision needed? What constraints exist?"
                  value={dec.context}
                  onChange={(e) => setDec({ ...dec, context: e.target.value })}
                  rows={2}
                />
              </Field>
              <Field label="Decision">
                <textarea
                  placeholder="What was decided and implemented?"
                  value={dec.decision}
                  onChange={(e) => setDec({ ...dec, decision: e.target.value })}
                  rows={2}
                />
              </Field>
              <Field label="Consequences">
                <textarea
                  placeholder="Tradeoffs, memory implications, performance results"
                  value={dec.consequences}
                  onChange={(e) => setDec({ ...dec, consequences: e.target.value })}
                  rows={2}
                />
              </Field>
              <div className="row">
                <button
                  className="primary"
                  disabled={!dec.title.trim() || !dec.decision.trim() || saving}
                  onClick={save}
                >
                  <Icon name="check" size={14} />
                  <span>{saving ? 'Recording ...' : 'Save Decision Entry'}</span>
                </button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </>
  )
}
