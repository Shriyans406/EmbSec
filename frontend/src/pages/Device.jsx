import { useCallback, useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, ErrorBox, Json, NoticeBox, PageHeader, Stat, Table } from '../lib/ui'

const QUICK = ['PING', 'VERSION', 'STATUS', 'RESETINFO', 'TEMP', 'PROF', 'LED TOGGLE']

export default function Device({ role }) {
  const status = usePoll(() => get('/device/status'), 8000)
  const [busy, setBusy] = useState(null)
  useLive(useCallback((m) => { if (m.type === 'board') setBusy(m.busy) }, []))
  const st = status.data
  const info = st?.info
  const history = usePoll(() => (info?.uid ? get(`/boards/${info.uid}/history`) : Promise.resolve(null)), 30000,
    [info?.uid])
  const [cmd, setCmd] = useState('PING')
  const [log, setLog] = useState([])
  const [err, setErr] = useState(null)
  const [sending, setSending] = useState(false)

  const send = async (text) => {
    setErr(null)
    setSending(true)
    try {
      const r = await post('/device/command', { command: text })
      setLog((l) => [{ at: new Date(), ...r }, ...l].slice(0, 30))
    } catch (e) {
      setErr(e)
    } finally {
      setSending(false)
    }
  }

  const connected = st?.connected

  return (
    <>
      <PageHeader
        title="Hardware Device"
        desc="Direct hardware bridge to the connected target board (Shrike Lite / RP2040) over serial"
        icon="device"
        actions={
          <button onClick={status.reload} title="Refresh Device State">
            <Icon name="refresh" size={14} className={status.loading ? 'spinner' : ''} />
            <span>Poll Hardware</span>
          </button>
        }
      />

      {connected === false && (
        <NoticeBox tone="bad">
          <span>
            <b>Target Board Disconnected:</b> {st.error || 'No serial handshake'}. Ensure the board is connected via USB. Host builds, reports, and knowledge base remain functional.
          </span>
        </NoticeBox>
      )}

      {(busy || st?.busy) && (
        <NoticeBox tone="warn">
          <span>Hardware lock active. Board is currently in use by: <b>{busy || st.busy}</b></span>
        </NoticeBox>
      )}

      <div className="stats">
        <Stat
          label="Link Connection"
          value={connected === null ? 'Busy' : connected ? 'Online' : 'Disconnected'}
          tone={connected ? 'ok' : connected === false ? 'bad' : 'warn'}
          icon="device"
        />
        <Stat
          label="Active Firmware"
          value={info ? `${info.firmware} ${info.version}` : '-'}
          icon="firmware"
        />
        <Stat
          label="Serial Port"
          value={info?.port || '-'}
          icon="terminal"
        />
        <Stat
          label="Unique Board ID"
          value={info?.uid ? String(info.uid).slice(0, 12) : '-'}
          icon="chip"
        />
      </div>

      <div className="grid">
        <Card
          title="Hardware Command Console"
          icon="terminal"
          actions={<span className="muted" style={{ fontSize: 12 }}>9600-8N1 Link</span>}
        >
          {can(role, 'agent') ? (
            <div style={{ marginBottom: 16 }}>
              <form
                className="row"
                onSubmit={(e) => { e.preventDefault(); if (cmd.trim()) send(cmd.trim()) }}
                style={{ marginBottom: 10 }}
              >
                <input
                  value={cmd}
                  onChange={(e) => setCmd(e.target.value)}
                  placeholder="Type ASCII protocol command (e.g. PING, TEMP)"
                  aria-label="Hardware Command"
                  style={{ flex: 1 }}
                />
                <button className="primary" disabled={!connected || sending}>
                  {sending ? 'Sending ...' : 'Execute'}
                </button>
              </form>

              <div className="row" style={{ gap: 6 }}>
                <span className="muted" style={{ fontSize: 12, marginRight: 4 }}>Quick Commands:</span>
                {QUICK.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!connected || sending}
                    onClick={() => { setCmd(q); send(q) }}
                    style={{ padding: '4px 8px', fontSize: 11.5 }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted" style={{ marginBottom: 16 }}>Interactive hardware execution requires Agent or Operator privileges.</p>
          )}

          <ErrorBox error={err} />

          <Table
            rows={log}
            empty="No hardware commands executed in this session."
            cols={[
              { label: 'Timestamp', render: (r) => r.at.toLocaleTimeString() },
              { label: 'Command', render: (r) => <code className="inline-code">{r.command}</code> },
              { label: 'Hardware Response', render: (r) => <code className="inline-code">{r.reply}</code> },
              { label: 'Latency', render: (r) => <Badge value={r.latency_ms != null ? `${r.latency_ms} ms` : '-'} tone="info" /> },
            ]}
          />
        </Card>

        <Card title="Firmware Deployment History" icon="history">
          <Table
            rows={history.data?.firmware_periods}
            empty="No flash deployment history recorded for this board UID."
            cols={[
              { label: 'Installed', render: (r) => when(r.from) },
              { label: 'Superseded', render: (r) => (r.until ? when(r.until) : <Badge value="Active Now" tone="ok" />) },
              { label: 'Build', render: (r) => <code>#{r.build_id}</code> },
              { key: 'project', label: 'Project' },
              { key: 'approved_by', label: 'Authorized By' },
            ]}
          />
        </Card>
      </div>

      {st && (
        <Card title="Hardware Subsystem Telemetry" icon="chip">
          <Json value={st} />
        </Card>
      )}
    </>
  )
}
