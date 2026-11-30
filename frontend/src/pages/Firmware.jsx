import { useState } from 'react'
import { can, get, post } from '../lib/api'
import { usePoll, when } from '../lib/hooks'
import { Icon } from '../lib/icons'
import { Badge, Card, ErrorBox, PageHeader, Table } from '../lib/ui'

function Build({ id }) {
  const b = usePoll(() => get(`/builds/${id}`), 0, [id])
  const d = b.data
  if (!d) return null

  return (
    <Card
      title={`Build #${d.id} - ${d.project}`}
      icon="cpu"
      actions={<Badge value={d.status} />}
    >
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16, fontSize: 13 }}>
        <span className="muted">Flash: <b>{d.flash_bytes} B ({d.flash_pct}%)</b></span>
        <span className="muted">RAM: <b>{d.ram_bytes} B</b></span>
        <span className="muted">Harness: <b>{d.harness_version}</b></span>
        <span className="muted">Source SHA: <code>{d.sources_sha256?.slice(0, 8)}</code></span>
      </div>

      <Table
        rows={d.diagnostics}
        empty="Clean build: No compiler warnings or diagnostics reported."
        cols={[
          { label: 'Severity', render: (x) => <Badge value={x.severity === 'error' ? 'FAILED' : x.severity} /> },
          { label: 'Location', render: (x) => <code>{`${x.file || ''}:${x.line || ''}`}</code> },
          { key: 'message', label: 'Diagnostic Message' },
        ]}
      />
    </Card>
  )
}

export default function Firmware({ role }) {
  const projects = usePoll(() => get('/projects'), 15000)
  const [project, setProject] = useState(null)
  const [file, setFile] = useState(null)
  const [build, setBuild] = useState(null)
  const [err, setErr] = useState(null)
  const [building, setBuilding] = useState(false)

  const builds = usePoll(() => get(`/builds?limit=20${project ? `&project=${project}` : ''}`), 10000, [project])
  const source = usePoll(
    () => (project && file ? get(`/projects/${project}/sources/${file}`) : Promise.resolve(null)),
    0,
    [project, file]
  )

  const p = (projects.data || []).find((x) => x.name === project)

  const startBuild = async () => {
    setErr(null)
    setBuilding(true)
    try {
      await post('/builds', { project })
      builds.reload()
    } catch (e) {
      setErr(e)
    } finally {
      setBuilding(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Firmware Engineering"
        desc="Firmware source repository, toolchain compilation engine, and binary memory layout analysis"
        icon="firmware"
        actions={
          <button onClick={() => { projects.reload(); builds.reload() }} title="Refresh Builds">
            <Icon name="refresh" size={14} className={builds.loading ? 'spinner' : ''} />
            <span>Refresh</span>
          </button>
        }
      />

      <div className="grid">
        <Card title="Firmware Projects" icon="cpu">
          <Table
            rows={projects.data}
            onRow={(r) => { setProject(r.name); setFile(null) }}
            cols={[
              { key: 'name', label: 'Project Name', render: (r) => <b>{r.name}</b> },
              { label: 'Sources', render: (r) => <Badge value={`${r.files.length} files`} tone="info" /> },
              {
                label: 'Latest Build',
                render: (r) =>
                  r.last_build ? (
                    <span>
                      <code>#{r.last_build.id}</code> <Badge value={r.last_build.status} />
                    </span>
                  ) : (
                    <span className="muted">-</span>
                  ),
              },
            ]}
          />
        </Card>

        {p && (
          <Card
            title={`Project: ${p.name}`}
            icon="file-text"
            actions={
              can(role, 'agent') && (
                <button className="primary" onClick={startBuild} disabled={building}>
                  <Icon name="cpu" size={16} />
                  <span>{building ? 'Compiling ...' : 'Compile Build'}</span>
                </button>
              )
            }
          >
            <ErrorBox error={err} />
            <div className="row" style={{ marginBottom: 12 }}>
              {p.files.map((f) => (
                <button
                  key={f.name}
                  className={file === f.name ? 'on' : ''}
                  onClick={() => setFile(f.name)}
                  style={{ fontSize: 12, padding: '4px 10px' }}
                >
                  {f.name} ({f.size} B)
                </button>
              ))}
            </div>
            {source.data && (
              <pre style={{ maxHeight: 380, overflow: 'auto' }}>
                <code>{source.data.content}</code>
              </pre>
            )}
          </Card>
        )}
      </div>

      <Card
        title={project ? `Build Artifacts: ${project}` : 'Recent Firmware Builds'}
        icon="history"
      >
        <Table
          rows={builds.data}
          onRow={(r) => setBuild(r.id)}
          cols={[
            { key: 'id', label: 'Build ID', render: (r) => <code>#{r.id}</code> },
            { key: 'project', label: 'Project' },
            { label: 'Status', render: (r) => <Badge value={r.status} /> },
            {
              key: 'errors',
              label: 'Errors',
              render: (r) => (r.errors > 0 ? <Badge value={r.errors} tone="bad" /> : '0'),
            },
            {
              key: 'warnings',
              label: 'Warnings',
              render: (r) => (r.warnings > 0 ? <Badge value={r.warnings} tone="warn" /> : '0'),
            },
            { label: 'Built At', render: (r) => when(r.started_at) },
          ]}
        />
      </Card>

      {build && <Build id={build} />}
    </>
  )
}
