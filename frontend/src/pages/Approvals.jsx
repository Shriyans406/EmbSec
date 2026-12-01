import { useCallback, useState } from 'react'
import { can, get, post } from '../lib/api'
import { HardwareLed } from '../lib/embedded'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, ConfirmDialog, Empty, ErrorBox, NoticeBox, PageHeader, Table } from '../lib/ui'

function Proposal({ job, role, onDone }) {
  const [open, setOpen] = useState(false)
  const [err, setErr] = useState(null)
  const [rejecting, setRejecting] = useState(false)
  const checks = job.params?.checks || []
  const operator = can(role, 'operator')

  const reject = async () => {
    setRejecting(true)
    try {
      await post(`/jobs/${job.id}/reject`, { reason: 'rejected in the dashboard' })
      onDone()
    } catch (e) {
      setErr(e)
    } finally {
      setRejecting(false)
    }
  }

  const hasFailingChecks = checks.some((c) => c.status === 'FAIL')

  return (
    <Card
      title={`Flash Proposal #${job.id}: ${job.summary}`}
      icon="shield-check"
      actions={<Badge value={job.status} tone="warn" />}
    >
      <div className="proposal-meta muted" style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12, fontSize: 12 }}>
        <span>Initiator: <b>{job.requested_by}</b></span>
        <span>Generated: <b>{when(job.created_at)}</b></span>
        <span>Timeout: <b>{when(job.expires_at)}</b></span>
      </div>

      <Table
        rows={checks}
        cols={[
          { label: 'Hardware Pre-Flight Check', key: 'name' },
          { label: 'Check Status', render: (c) => <Badge value={c.status} /> },
          { label: 'Diagnostics &amp; Boundaries', key: 'detail' },
        ]}
        empty="No pre-flight hardware checks recorded."
      />

      <ErrorBox error={err} />

      {operator ? (
        <div className="row end" style={{ marginTop: 12 }}>
          <button onClick={reject} disabled={rejecting}>
            {rejecting ? 'Rejecting ...' : 'Reject Proposal'}
          </button>
          <button
            className="danger"
            disabled={hasFailingChecks}
            onClick={() => setOpen(true)}
            title={hasFailingChecks ? 'Cannot approve proposal with failing pre-flight checks' : ''}
          >
            <Icon name="shield-check" size={14} />
            <span>Authorize Physical Flash ...</span>
          </button>
        </div>
      ) : (
        <NoticeBox tone="warn">
          <span>Hardware Safety Policy: Only users with the <b>Operator</b> role can authorize firmware deployments. Autonomous agents and viewers cannot bypass this physical write gate.</span>
        </NoticeBox>
      )}

      {open && (
        <ConfirmDialog
          title={`Authorize Physical Flash for Job #${job.id}?`}
          token={job.confirm_token || ''}
          onClose={() => setOpen(false)}
          onConfirm={async (typed) => {
            await post(`/jobs/${job.id}/approve`, { confirm: typed })
            onDone()
          }}
        >
          <p>
            You are about to flash new firmware onto the physical board: <b>{job.summary}</b>.
            If the image fails post-flash health verification, the deploy engine will automatically revert to known-good fallback.
          </p>
        </ConfirmDialog>
      )}
    </Card>
  )
}

export default function Approvals({ role }) {
  const waiting = usePoll(() => get('/jobs?status=AWAITING_APPROVAL&limit=50'), 10000)
  const deployments = usePoll(() => get('/deployments?limit=20'), 15000)
  const kg = usePoll(() => get('/known-good'), 30000)

  const { reload: reloadWaiting } = waiting
  const { reload: reloadDeployments } = deployments

  const reload = useCallback(() => {
    reloadWaiting()
    reloadDeployments()
  }, [reloadWaiting, reloadDeployments])

  useLive(useCallback((m) => { if (m.type === 'job') reload() }, [reload]))

  const pendingList = waiting.data || []

  return (
    <>
      <PageHeader
        title="Hardware Security Gates &amp; Approvals"
        desc="Human-in-the-loop security authorization gate for physical board deployments and firmware flashing"
        icon="approvals"
        badge={pendingList.length > 0 && <span className="nav-badge-alert">{pendingList.length} PENDING</span>}
        actions={
          <div className="row" style={{ gap: 8 }}>
            <HardwareLed color={pendingList.length > 0 ? 'amber' : 'green'} active={true} label={pendingList.length > 0 ? 'GATE LOCKED' : 'ALL CLEAR'} />
            <button onClick={reload} title="Refresh Approvals">
              <Icon name="refresh" size={13} className={waiting.loading ? 'spinner' : ''} />
              <span>Refresh Gates</span>
            </button>
          </div>
        }
      />

      <p className="muted" style={{ marginBottom: 16 }}>
        Hardware safety gate: no binary is written to microcontroller flash without explicit operator cryptographic verification.
        Automated pipelines, remediations, and performance loops pause at this gate until authorized.
      </p>

      {pendingList.length === 0 ? (
        <Card title="Pending Authorization Queue" icon="shield-check">
          <Empty icon="check-circle">
            All clear. There are currently no firmware flash proposals awaiting operator authorization.
          </Empty>
        </Card>
      ) : (
        pendingList.map((j) => (
          <Proposal key={j.id} job={j} role={role} onDone={reload} />
        ))
      )}

      <div className="grid">
        <Card title="Recent Flash Deployments" icon="history">
          <Table
            rows={deployments.data}
            cols={[
              { key: 'id', label: 'ID', render: (d) => <code>#{d.id}</code> },
              { key: 'kind', label: 'Kind' },
              { label: 'Status', render: (d) => <Badge value={d.status} /> },
              { label: 'Build', render: (d) => (d.build_id ? <code>#{d.build_id}</code> : '-') },
              { key: 'approved_by', label: 'Authorized By' },
              { label: 'Timestamp', render: (d) => when(d.started_at) },
            ]}
          />
        </Card>

        <Card title="Hardware Fallback &amp; Factory Images" icon="shield">
          {kg.data && (
            <Table
              rows={[
                { id: 1, name: 'known-good', ...kg.data.known_good },
                { id: 2, name: 'factory-backup', ...kg.data.factory_backup },
              ]}
              cols={[
                { key: 'name', label: 'Recovery Slot' },
                { label: 'Present', render: (r) => <Badge value={String(!!r.present)} /> },
                { label: 'Verified', render: (r) => <Badge value={String(!!r.valid)} /> },
                { key: 'label', label: 'Description' },
              ]}
            />
          )}
        </Card>
      </div>
    </>
  )
}
