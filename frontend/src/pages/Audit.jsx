import { useCallback, useState } from 'react'
import { get } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, NoticeBox, PageHeader, Table } from '../lib/ui'

export default function Audit() {
  const [action, setAction] = useState('')
  const log = usePoll(
    () => get(`/audit?limit=200${action ? `&action=${encodeURIComponent(action)}` : ''}`),
    15000,
    [action]
  )
  const reload = log.reload
  useLive(useCallback((m) => { if (m.type === 'audit') reload() }, [reload]))
  const chain = usePoll(() => get('/audit/verify'), 60000)

  return (
    <>
      <PageHeader
        title="Immutable Cryptographic Audit Ledger"
        desc="SHA-256 tamper-evident hash chain tracking every API operation, autonomous agent tool call, and authorization decision"
        icon="audit"
        actions={
          <button onClick={() => { log.reload(); chain.reload() }} title="Verify Ledger">
            <Icon name="refresh" size={14} className={log.loading ? 'spinner' : ''} />
            <span>Verify &amp; Refresh</span>
          </button>
        }
      />

      {chain.data && (
        chain.data.ok ? (
          <NoticeBox tone="ok">
            <span>
              <b>Cryptographic Ledger Intact:</b> All {chain.data.checked} entries verified against SHA-256 hash chain. Current head hash: <code>{chain.data.head?.slice(0, 24)}...</code>
            </span>
          </NoticeBox>
        ) : (
          <NoticeBox tone="bad">
            <span>
              <b>CRITICAL INTEGRITY VIOLATION:</b> Hash chain broken at entry #{chain.data.first_bad}: {chain.data.reason}. Database records may have been tampered with.
            </span>
          </NoticeBox>
        )
      )}

      <Card
        title="Ledger Entries"
        icon="history"
        actions={
          <input
            placeholder="Filter by action (e.g. tool, deploy)"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            style={{ width: 240 }}
          />
        }
      >
        <Table
          rows={log.data}
          empty="No audit events recorded matching criteria."
          cols={[
            { key: 'id', label: 'ID', render: (r) => <code>#{r.id}</code> },
            { label: 'Timestamp', render: (r) => when(r.ts) },
            { key: 'actor', label: 'Actor', render: (r) => <b>{r.actor}</b> },
            { key: 'role', label: 'Role', render: (r) => <Badge value={r.role} /> },
            { key: 'action', label: 'Action Kind' },
            {
              label: 'Target Resource',
              render: (r) => <code className="inline-code">{(r.target || '').slice(0, 80)}</code>,
            },
            {
              label: 'Outcome',
              render: (r) => (
                <Badge
                  value={r.outcome}
                  tone={
                    /^(ok|2\d\d)$/.test(r.outcome || '')
                      ? 'ok'
                      : /refused|40[13]|error/.test(r.outcome || '')
                      ? 'bad'
                      : 'muted'
                  }
                />
              ),
            },
            { key: 'request_id', label: 'Trace ID', render: (r) => (r.request_id ? <code>{r.request_id.slice(0, 8)}</code> : '-') },
          ]}
        />
      </Card>
    </>
  )
}
