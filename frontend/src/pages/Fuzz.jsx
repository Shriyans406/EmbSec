import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { CircularGauge, HardwareLed, WaveformStrip } from '../lib/embedded'
import { go, usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, Field, Json, PageHeader, Table } from '../lib/ui'

const FAMILIES = ['boundary', 'overflow', 'mutation', 'malformed', 'oversize', 'invalid', 'state', 'timeout']

function Finding({ id, role }) {
  const f = usePoll(() => get(`/fuzz/findings/${id}`), 5000, [id])
  const [err, setErr] = useState(null)
  const act = async (fn) => {
    setErr(null)
    try {
      await fn()
      f.reload()
    } catch (e) {
      setErr(e)
    }
  }

  const x = f.data
  if (!x) return null

  return (
    <Card
      title={`Finding #${x.id}: ${x.kind} on ${x.signature.split(':')[1] || x.signature}`}
      icon="bug"
      actions={
        <div className="row">
          <Badge value={x.severity} />
          <Badge value={x.status} />
          {can(role, 'agent') && (
            <button
              onClick={() => act(() => post(`/fuzz/findings/${id}/reproduce`, { attempts: 3, minimise: true }))}
            >
              Reproduce &amp; Minimize
            </button>
          )}
          {can(role, 'agent') && x.severity !== 'info' && !['fixed', 'wont_fix'].includes(x.status) && (
            <button
              className="primary"
              onClick={() =>
                act(async () => {
                  const r = await post('/remediations', { finding_id: x.id })
                  go(`remediations/${r.id}`)
                })
              }
            >
              <Icon name="wrench" size={13} />
              <span>Launch Auto-Remediation</span>
            </button>
          )}
        </div>
      }
    >
      <p style={{ fontSize: 13.5, margin: '0 0 10px' }}>{x.detail}</p>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12, fontSize: 12 }} className="muted">
        <span>CWE: <b>{x.cwe}</b></span>
        <span>Occurrences: <b>{x.occurrences}</b></span>
        <span>Observed on Build: <code>#{x.build_id}</code></span>
        <span>Campaign: <code>#{x.campaign_id}</code></span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
        <div>
          <span className="muted" style={{ marginRight: 8, fontSize: 11, textTransform: 'uppercase' }}>Raw Reproducer Payload:</span>
          <code className="inline-code">{x.input_text}</code>
        </div>
        {x.minimized && x.minimized !== x.input_text && (
          <div>
            <span className="muted" style={{ marginRight: 8, fontSize: 11, textTransform: 'uppercase' }}>Minimized Delta:</span>
            <code className="inline-code" style={{ color: 'var(--ok)' }}>{x.minimized}</code>
          </div>
        )}
        <div>
          <span className="muted" style={{ marginRight: 8, fontSize: 11, textTransform: 'uppercase' }}>Hardware Response:</span>
          <code className="inline-code" style={{ color: '#ff5252' }}>{String(x.reply)}</code>
        </div>
      </div>

      <ErrorBox error={err} />
      {x.reproductions.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <h4 style={{ margin: '0 0 6px' }}>Reproduction Trials</h4>
          <Json
            value={x.reproductions.map((r) => ({
              build: r.build_id,
              status: r.status,
              hits: `${r.hits}/${r.attempts}`,
              recipe: r.recipe,
            }))}
          />
        </div>
      )}
    </Card>
  )
}

export default function Fuzz({ role }) {
  const camps = usePoll(() => get('/fuzz/campaigns?limit=20'), 8000)
  const findings = usePoll(() => get('/fuzz/findings?min_severity=low&limit=100'), 8000)
  const [form, setForm] = useState({ project: '', max_inputs: 200, families: FAMILIES })
  const [open, setOpen] = useState(null)
  const [err, setErr] = useState(null)
  const [starting, setStarting] = useState(false)

  const start = async () => {
    setErr(null)
    setStarting(true)
    try {
      await post('/fuzz/campaigns', {
        project: form.project || undefined,
        max_inputs: Number(form.max_inputs),
        families: form.families,
      })
      camps.reload()
    } catch (e) {
      setErr(e)
    } finally {
      setStarting(false)
    }
  }

  const findingList = findings.data || []
  const critFindings = findingList.filter((f) => ['critical', 'high'].includes(f.severity)).length

  return (
    <>
      <PageHeader
        title="Hardware Fault Fuzzing &amp; Vulnerabilities"
        desc="Hardware-in-the-loop autonomous fuzzing engine with anomaly triage and boundary corpus generation"
        icon="fuzz"
        actions={
          <div className="row" style={{ gap: 8 }}>
            <HardwareLed color={critFindings > 0 ? 'red' : 'green'} active={true} label={critFindings > 0 ? `${critFindings} FAULTS` : 'ZERO FAULTS'} />
            <button onClick={() => { camps.reload(); findings.reload() }} title="Refresh Fuzzing Data">
              <Icon name="refresh" size={13} className={camps.loading ? 'spinner' : ''} />
              <span>Refresh Fuzzing</span>
            </button>
          </div>
        }
      />

      {/* Embedded Fuzzing Telemetry Bar */}
      <div className="card" style={{ marginBottom: 18, background: 'var(--bg-surface-elevated)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
          <CircularGauge
            value={findingList.length}
            max={50}
            unit=""
            label="FINDINGS"
            sublabel="Observed Anomalies"
            tone={findingList.length > 0 ? 'amber' : 'green'}
            size={115}
          />
          <CircularGauge
            value={critFindings}
            max={20}
            unit=""
            label="CRITICAL/HIGH"
            sublabel="Severe Faults"
            tone={critFindings > 0 ? 'rose' : 'green'}
            size={115}
          />
          <div style={{ flex: 1, minWidth: 260 }}>
            <WaveformStrip
              data={[4, 7, 3, 9, 14, 8, 12, 18, 6, 11, 15, 9, 13, 8]}
              height={44}
              color="#ff1744"
              label="MUTATION ANOMALY FREQUENCY OVER CYCLES"
            />
          </div>
        </div>
      </div>

      {can(role, 'agent') && (
        <Card title="Initialize Hardware Fuzzing Campaign" icon="bug">
          <div className="form">
            <div className="row">
              <Field label="Target Project Scope" hint="Project specification and existing test suites seed the corpus">
                <input
                  placeholder="e.g. calc2 (leave blank for general harness)"
                  value={form.project}
                  onChange={(e) => setForm({ ...form, project: e.target.value })}
                />
              </Field>
              <Field label="Max Input Mutation Budget" hint="Inputs to execute before termination">
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={form.max_inputs}
                  onChange={(e) => setForm({ ...form, max_inputs: e.target.value })}
                  style={{ width: 140 }}
                />
              </Field>
            </div>

            <div style={{ margin: '6px 0' }}>
              <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>
                Vulnerability Mutation Families:
              </span>
              <div className="row" style={{ gap: 10 }}>
                {FAMILIES.map((f) => (
                  <label key={f} className="row" style={{ cursor: 'pointer', fontSize: 12 }}>
                    <input
                      type="checkbox"
                      style={{ width: 'auto' }}
                      checked={form.families.includes(f)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          families: e.target.checked
                            ? [...form.families, f]
                            : form.families.filter((x) => x !== f),
                        })
                      }
                    />
                    <span>{f}</span>
                  </label>
                ))}
              </div>
            </div>

            <p className="muted" style={{ fontSize: 11.5 }}>
              Safety Guardrails: Watchdog timers protect against unrecoverable hangs. The fuzzer respects hardware reset limits and strictly avoids bootloader or permanent write cycles.
            </p>

            <div className="row">
              <button
                className="primary"
                disabled={!form.families.length || starting}
                onClick={start}
              >
                <Icon name="sparkles" size={14} />
                <span>{starting ? 'Spawning Campaign ...' : 'Start Fuzzing Campaign'}</span>
              </button>
            </div>
            <ErrorBox error={err} />
          </div>
        </Card>
      )}

      <div className="grid">
        <Card title="Active &amp; Historical Campaigns" icon="terminal">
          <Table
            rows={camps.data}
            cols={[
              { key: 'id', label: 'ID', render: (c) => <code>#{c.id}</code> },
              { label: 'Status', render: (c) => <Badge value={c.status} /> },
              { key: 'project', label: 'Project' },
              { label: 'Build', render: (c) => (c.build_id ? <code>#{c.build_id}</code> : '-') },
              { label: 'Progress', render: (c) => `${c.inputs_sent}/${c.inputs_planned}` },
              { key: 'anomalies', label: 'Anomalies' },
              { key: 'resets', label: 'Resets' },
              {
                key: 'findings',
                label: 'Findings',
                render: (c) => (c.findings > 0 ? <Badge value={c.findings} tone="bad" /> : '0'),
              },
              { label: 'Started', render: (c) => when(c.created_at) },
            ]}
          />
        </Card>

        <Card title="Vulnerability Findings" icon="bug">
          <Table
            rows={findings.data}
            onRow={(f) => setOpen(open === f.id ? null : f.id)}
            cols={[
              { key: 'id', label: 'ID', render: (f) => <code>#{f.id}</code> },
              { label: 'Severity', render: (f) => <Badge value={f.severity} /> },
              { key: 'kind', label: 'Class' },
              {
                label: 'Reproducer Input',
                render: (f) => (
                  <code className="inline-code">
                    {(f.minimized || f.input_text).slice(0, 36)}
                  </code>
                ),
              },
              { label: 'Status', render: (f) => <Badge value={f.status} /> },
            ]}
          />
        </Card>
      </div>

      {open && <Finding id={open} role={role} />}
    </>
  )
}
