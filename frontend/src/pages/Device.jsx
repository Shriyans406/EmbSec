import { useCallback, useState } from 'react'
import { can, get, post } from '../lib/api'
import { HardwareLed, TargetBoardSimulator, WaveformStrip } from '../lib/embedded'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { useLive } from '../lib/live'
import { Badge, Card, ErrorBox, Json, NoticeBox, PageHeader, Stat, Table } from '../lib/ui'

const QUICK = ['PING', 'VERSION', 'STATUS', 'RESETINFO', 'TEMP', 'PROF', 'LED TOGGLE']

export default function Device({ role }) {
  const status = usePoll(() => get('/device/status'), 6000)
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
  const [latencies, setLatencies] = useState([12, 14, 11, 15, 18, 12, 14, 13, 16, 12])

  const send = async (text) => {
    setErr(null)
    setSending(true)
    try {
      const r = await post('/device/command', { command: text })
      setLog((l) => [{ at: new Date(), ...r }, ...l].slice(0, 30))
      if (r.latency_ms != null) {
        setLatencies((prev) => [...prev.slice(1), r.latency_ms])
      }
    } catch (e) {
      setErr(e)
    } finally {
      setSending(false)
    }
  }

  const connected = st?.connected
  const lastEntry = log[0]

  return (
    <>
      <PageHeader
        title="Hardware Target &amp; Serial Terminal"
        desc="Physical target microcontroller bridge (Shrike Lite RP2040), virtual LCD simulator, serial command console, and bus timing analysis"
        icon="device"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <HardwareLed color={connected ? 'green' : 'red'} active={connected !== false} label="USB LINK" />
            <button onClick={status.reload} title="Refresh Hardware Status">
              <Icon name="refresh" size={13} className={status.loading ? 'spinner' : ''} />
              <span>Poll Hardware</span>
            </button>
          </div>
        }
      />

      {connected === false && (
        <NoticeBox tone="bad">
          <span>
            <b>HARDWARE DISCONNECTED:</b> {st.error || 'No CDC serial response'}. Connect target board via USB-C. Firmware builds, memory reports, and knowledge base remain operational offline.
          </span>
        </NoticeBox>
      )}

      {(busy || st?.busy) && (
        <NoticeBox tone="warn">
          <span>Target board lock active. Currently allocated to: <b>{busy || st.busy}</b></span>
        </NoticeBox>
      )}

      {/* Target Board Interactive Simulator & Virtual LCD (User Reference Image Inspired) */}
      <TargetBoardSimulator
        connected={connected}
        fwName={info?.firmware || 'shrike_calc2'}
        fwVersion={info?.version || 'v1.4.2'}
        lastCmd={lastEntry?.command || 'PING'}
        lastReply={lastEntry?.reply || 'PONG 125MHz'}
        latencyMs={lastEntry?.latency_ms ?? 12}
        pulseRate={76}
        spo2={98}
        ledState={connected}
        onCommand={send}
      />

      <div className="stats">
        <Stat
          label="Hardware Link"
          value={connected === null ? 'BUSY' : connected ? 'CONNECTED' : 'DISCONNECTED'}
          tone={connected ? 'ok' : connected === false ? 'bad' : 'warn'}
          icon="device"
        />
        <Stat
          label="Target Firmware"
          value={info ? `${info.firmware} ${info.version}` : '-'}
          icon="firmware"
        />
        <Stat
          label="CDC Port Device"
          value={info?.port || '-'}
          icon="terminal"
        />
        <Stat
          label="Unique Board UID"
          value={info?.uid ? String(info.uid).slice(0, 12) : '-'}
          icon="chip"
        />
      </div>

      <div className="grid">
        <Card
          title="Serial Command Terminal"
          icon="terminal"
          actions={
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 11, fontFamily: 'var(--font-mono)' }}>115200 8N1</span>
              <HardwareLed color="amber" active={sending} label="TX/RX" blinking={sending} />
            </div>
          }
        >
          {can(role, 'agent') ? (
            <div style={{ marginBottom: 14 }}>
              <form
                className="row"
                onSubmit={(e) => { e.preventDefault(); if (cmd.trim()) send(cmd.trim()) }}
                style={{ marginBottom: 8 }}
              >
                <input
                  value={cmd}
                  onChange={(e) => setCmd(e.target.value)}
                  placeholder="Type ASCII protocol command (e.g. PING, TEMP, STATUS)"
                  aria-label="Hardware Command"
                  style={{ flex: 1, fontFamily: 'var(--font-mono)' }}
                />
                <button className="primary" disabled={!connected || sending}>
                  {sending ? 'Transmitting ...' : 'Execute Command'}
                </button>
              </form>

              <div className="row" style={{ gap: 5 }}>
                <span className="muted" style={{ fontSize: 11, marginRight: 2, textTransform: 'uppercase', fontFamily: 'var(--font-mono)' }}>
                  Quick Commands:
                </span>
                {QUICK.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={!connected || sending}
                    onClick={() => { setCmd(q); send(q) }}
                    style={{ padding: '3px 7px', fontSize: 10.5, fontFamily: 'var(--font-mono)' }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted" style={{ marginBottom: 14 }}>Interactive hardware execution requires Agent or Operator privileges.</p>
          )}

          {/* Logic Analyzer Style Waveform Trace */}
          <div style={{ marginBottom: 14 }}>
            <WaveformStrip
              data={latencies}
              height={44}
              color="#00f0ff"
              label="UART ROUND-TRIP LATENCY TRACE (MS)"
            />
          </div>

          <ErrorBox error={err} />

          <Table
            rows={log}
            empty="No hardware commands executed in this session."
            cols={[
              { label: 'Timestamp', render: (r) => r.at.toLocaleTimeString() },
              { label: 'Command', render: (r) => <code className="inline-code">{r.command}</code> },
              { label: 'Hardware Response', render: (r) => <code className="inline-code" style={{ color: '#00ff88' }}>{r.reply}</code> },
              { label: 'Roundtrip', render: (r) => <Badge value={r.latency_ms != null ? `${r.latency_ms} ms` : '-'} tone="info" /> },
            ]}
          />
        </Card>

        <Card title="Firmware Deployment Flash History" icon="history">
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
        <Card title="Raw Hardware Subsystem Telemetry" icon="chip">
          <Json value={st} />
        </Card>
      )}
    </>
  )
}
