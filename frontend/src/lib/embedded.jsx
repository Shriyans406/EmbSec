// Specialized Embedded Instrumentation Components
// Inspired by Embedded Wizard, TouchGFX, Saleae Logic, and Hardware Studio IDEs.
import { useId } from 'react'

/**
 * Circular Radial Gauge
 * Modeled directly on embedded LCD instrument panels (Pulse / SpO2 / Cycle dials).
 */
export function CircularGauge({
  value = 0,
  max = 100,
  min = 0,
  unit = '%',
  label = 'METRIC',
  size = 140,
  stroke = 10,
  tone = 'cyan', // 'cyan' | 'green' | 'amber' | 'rose' | 'purple'
  minLabel,
  maxLabel,
  sublabel
}) {
  const id = useId()
  const radius = (size - stroke * 2) / 2
  const center = size / 2
  const circumference = 2 * Math.PI * radius
  const valClamped = Math.min(Math.max(Number(value) || 0, min), max)
  const pct = max > min ? (valClamped - min) / (max - min) : 0
  const strokeDashoffset = circumference - pct * circumference

  const toneColors = {
    cyan: { stroke: 'url(#grad-cyan-' + id + ')', text: '#00f0ff', glow: 'rgba(0, 240, 255, 0.35)', start: '#00f0ff', end: '#0077ff' },
    green: { stroke: 'url(#grad-green-' + id + ')', text: '#00e676', glow: 'rgba(0, 230, 118, 0.35)', start: '#00e676', end: '#00b0ff' },
    amber: { stroke: 'url(#grad-amber-' + id + ')', text: '#ffb300', glow: 'rgba(255, 179, 0, 0.35)', start: '#ffb300', end: '#ff3d00' },
    rose: { stroke: 'url(#grad-rose-' + id + ')', text: '#ff1744', glow: 'rgba(255, 23, 68, 0.35)', start: '#ff1744', end: '#d500f9' },
    purple: { stroke: 'url(#grad-purple-' + id + ')', text: '#d500f9', glow: 'rgba(213, 0, 249, 0.35)', start: '#d500f9', end: '#651fff' }
  }

  const t = toneColors[tone] || toneColors.cyan

  return (
    <div className="embedded-gauge-wrapper" style={{ width: size, textAlign: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)', overflow: 'visible' }}>
          <defs>
            <linearGradient id={`grad-cyan-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00f0ff" />
              <stop offset="100%" stopColor="#0072ff" />
            </linearGradient>
            <linearGradient id={`grad-green-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#00e676" />
              <stop offset="100%" stopColor="#00b0ff" />
            </linearGradient>
            <linearGradient id={`grad-amber-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffb300" />
              <stop offset="100%" stopColor="#ff3d00" />
            </linearGradient>
            <linearGradient id={`grad-rose-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ff1744" />
              <stop offset="100%" stopColor="#d500f9" />
            </linearGradient>
            <linearGradient id={`grad-purple-${id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d500f9" />
              <stop offset="100%" stopColor="#651fff" />
            </linearGradient>
          </defs>

          {/* Background Track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--inst-track, rgba(255, 255, 255, 0.08))"
            strokeWidth={stroke}
          />

          {/* Active Radial Arc */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={t.stroke}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
              filter: `drop-shadow(0 0 6px ${t.glow})`
            }}
          />
        </svg>

        {/* Center Digital Readout */}
        <div className="embedded-gauge-center" style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none'
        }}>
          <span className="gauge-label" style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
            {label}
          </span>
          <div className="gauge-val-group" style={{ display: 'flex', alignItems: 'baseline', gap: 2, margin: '2px 0' }}>
            <span className="gauge-value" style={{ fontSize: size > 120 ? 26 : 20, fontWeight: 800, fontFamily: 'var(--font-mono)', color: t.text, lineHeight: 1 }}>
              {value}
            </span>
            {unit && (
              <span className="gauge-unit" style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
                {unit}
              </span>
            )}
          </div>
          {sublabel && (
            <span className="gauge-sub" style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>
              {sublabel}
            </span>
          )}
        </div>
      </div>

      {(minLabel || maxLabel) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginTop: 4 }}>
          <span>{minLabel || `${min}${unit}`}</span>
          <span>{maxLabel || `${max}${unit}`}</span>
        </div>
      )}
    </div>
  )
}

/**
 * Embedded Memory (RAM / Flash) Map Histogram
 * Inspired directly by the Embedded Wizard "Memory (RAM) usage" window in the reference image.
 */
export function MemoryUsageBar({
  title = 'Hardware Memory Footprint',
  flashUsed = 34500,
  flashTotal = 2097152, // 2MB on RP2040
  ramUsed = 18400,
  ramTotal = 262144, // 264KB on RP2040
  segments = [
    { label: '.text (Code)', bytes: 24200, color: '#00e676' },
    { label: '.rodata (Constants)', bytes: 5800, color: '#00b0ff' },
    { label: '.data (Initialized)', bytes: 2100, color: '#ffb300' },
    { label: '.bss (Static RAM)', bytes: 2400, color: '#d500f9' },
    { label: 'Heap & Stack', bytes: 13900, color: '#ff3d00' },
  ]
}) {
  const flashPct = Math.round((flashUsed / flashTotal) * 1000) / 10
  const ramPct = Math.round((ramUsed / ramTotal) * 1000) / 10

  const formatBytes = (b) => {
    if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`
    if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`
    return `${b} B`
  }

  return (
    <div className="embedded-memory-panel">
      <div className="memory-panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="hw-chip-tag">MEM_STAT</span>
          <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.02em' }}>{title}</span>
        </div>
        <div style={{ display: 'flex', gap: 14, fontSize: 11.5, fontFamily: 'var(--font-mono)' }}>
          <span style={{ color: 'var(--ok)' }}>
            FLASH: <b>{formatBytes(flashUsed)}</b> / {formatBytes(flashTotal)} ({flashPct}%)
          </span>
          <span style={{ color: 'var(--info)' }}>
            SRAM: <b>{formatBytes(ramUsed)}</b> / {formatBytes(ramTotal)} ({ramPct}%)
          </span>
        </div>
      </div>

      {/* Segmented Stacked Bar Graph */}
      <div className="memory-stacked-track" style={{ height: 18, borderRadius: 4, display: 'flex', overflow: 'hidden', background: 'rgba(255,255,255,0.06)', margin: '10px 0 8px', border: '1px solid var(--border-subtle)' }}>
        {segments.map((seg, i) => {
          const segPct = Math.max((seg.bytes / (flashUsed + ramUsed)) * 100, 2)
          return (
            <div
              key={i}
              style={{
                width: `${segPct}%`,
                background: seg.color,
                transition: 'width 0.4s ease',
                position: 'relative'
              }}
              title={`${seg.label}: ${formatBytes(seg.bytes)}`}
            />
          )
        })}
      </div>

      {/* Segment Legend */}
      <div className="memory-legend" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 11, color: 'var(--text-secondary)' }}>
        {segments.map((seg, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: seg.color }} />
            <span>{seg.label}: <b style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>{formatBytes(seg.bytes)}</b></span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Embedded Hardware Target Board Simulator & OLED Display
 * Directly inspired by the "Prototype Application / Oximeter" visualizer in the reference screenshot!
 */
export function TargetBoardSimulator({
  connected = true,
  fwName = 'shrike_calc2',
  fwVersion = 'v1.4.2',
  lastCmd = 'PING',
  lastReply = 'PONG 125MHz',
  latencyMs = 12,
  pulseRate = 75,
  spo2 = 98,
  ledState = true
}) {
  return (
    <div className="target-board-chassis">
      {/* Physical Board Silkscreen Header */}
      <div className="board-silkscreen-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="board-pin-group">
            <span className="board-pin" />
            <span className="board-pin" />
            <span className="board-pin" />
            <span className="board-pin" />
          </span>
          <span className="board-model-label">TARGET: RP2040 DUAL-CORE CORTEX-M0+</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <HardwareLed color="green" active={connected} label="USB VBUS" />
          <HardwareLed color="amber" active={connected} label="UART TX/RX" blinking={connected} />
          <HardwareLed color="cyan" active={ledState} label="GPIO25 LED" />
        </div>
      </div>

      <div className="board-inner-grid">
        {/* Virtual Embedded LCD / OLED Display (matching the prototype in user screenshot) */}
        <div className="embedded-lcd-bezel">
          <div className="lcd-header-telemetry">
            <span className="lcd-app-title">PROTOTYPE EMU: {fwName}</span>
            <span className="lcd-time-readout">{fwVersion}</span>
          </div>

          <div className="lcd-screen-content">
            {/* SpO2 Left Column */}
            <div className="lcd-left-stat">
              <span className="lcd-sensor-icon">O₂</span>
              <div className="lcd-big-pct">
                <span className="lcd-huge-num">{spo2}</span>
                <span className="lcd-pct-symbol">%</span>
              </div>
              <span className="lcd-sub-range">STABLE [95-100]</span>
            </div>

            {/* Pulse & Dial Gauges */}
            <div className="lcd-center-gauges">
              <div className="lcd-mini-dial">
                <span className="lcd-dial-label">PULSE MAX</span>
                <span className="lcd-dial-val">130</span>
              </div>
              <div className="lcd-mini-dial">
                <span className="lcd-dial-label">PULSE MIN</span>
                <span className="lcd-dial-val">50</span>
              </div>
            </div>

            {/* Main Pulse Gauge */}
            <div className="lcd-main-gauge">
              <CircularGauge
                value={pulseRate}
                max={150}
                min={40}
                unit="BPM"
                label="PULSE"
                size={110}
                stroke={8}
                tone="rose"
              />
            </div>
          </div>

          {/* LCD Bottom Control Bar */}
          <div className="lcd-bottom-bar">
            <span className="lcd-status-pill">
              {connected ? 'HARDWARE LINK ACTIVE' : 'NO CARRIER'}
            </span>
            <div className="lcd-cmd-preview">
              CMD: <code>{lastCmd}</code> &rarr; <code>{lastReply}</code> ({latencyMs}ms)
            </div>
          </div>
        </div>

        {/* Right Side: Microcontroller Physical Telemetry */}
        <div className="board-mcu-inspector">
          <div className="mcu-package-view">
            <div className="mcu-chip-body">
              <div className="mcu-notch" />
              <div className="mcu-logo-text">RP2-B2</div>
              <div className="mcu-sub-text">ARM CORTEX-M0+</div>
              <div className="mcu-freq-tag">125.0 MHz</div>
            </div>
          </div>

          <div className="mcu-telemetry-rows">
            <div className="mcu-row">
              <span className="mcu-k">CORE VOLTAGE</span>
              <span className="mcu-v" style={{ color: '#00e676' }}>1.10 V (REG)</span>
            </div>
            <div className="mcu-row">
              <span className="mcu-k">I/O RAIL</span>
              <span className="mcu-v">3.30 V</span>
            </div>
            <div className="mcu-row">
              <span className="mcu-k">BOOT MODE</span>
              <span className="mcu-v">XIP FLASH (QSPI)</span>
            </div>
            <div className="mcu-row">
              <span className="mcu-k">SERIAL PORT</span>
              <span className="mcu-v" style={{ color: '#00f0ff' }}>CDC 115200 8N1</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Realistic Hardware LED Indicator
 */
export function HardwareLed({ color = 'green', active = true, label, blinking = false }) {
  const colorMap = {
    green: { on: '#00e676', glow: 'rgba(0, 230, 118, 0.65)', off: '#1b3b28' },
    amber: { on: '#ffb300', glow: 'rgba(255, 179, 0, 0.65)', off: '#3d2e10' },
    cyan: { on: '#00f0ff', glow: 'rgba(0, 240, 255, 0.65)', off: '#102e3b' },
    red: { on: '#ff1744', glow: 'rgba(255, 23, 68, 0.65)', off: '#3b1419' }
  }

  const c = colorMap[color] || colorMap.green

  return (
    <div className="hardware-led-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
      <span
        className={`hw-led-light ${blinking && active ? 'hw-led-blink' : ''}`}
        style={{
          width: 7,
          height: 7,
          borderRadius: '50%',
          backgroundColor: active ? c.on : c.off,
          boxShadow: active ? `0 0 7px ${c.glow}, inset 0 0 2px #ffffff` : 'none',
          transition: 'all 0.15s ease',
          display: 'inline-block'
        }}
      />
      {label && <span>{label}</span>}
    </div>
  )
}

/**
 * Waveform / Signal Trace Strip
 * Oscilloscope / Logic Analyzer style trace.
 */
export function WaveformStrip({
  data = [12, 14, 11, 15, 20, 13, 12, 14, 18, 11, 13, 12, 16, 14, 12],
  height = 42,
  color = '#00f0ff',
  label = 'SIGNAL BUS (JITTER)'
}) {
  if (!data || data.length < 2) return null
  const W = 320
  const max = Math.max(...data) * 1.2 || 1
  const min = Math.min(...data) * 0.8 || 0
  const range = max - min || 1

  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W
    const y = height - ((v - min) / range) * (height - 8) - 4
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')

  return (
    <div className="waveform-box" style={{ background: '#070b12', border: '1px solid rgba(0,240,255,0.2)', borderRadius: 4, padding: '6px 10px', position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'rgba(0,240,255,0.7)', marginBottom: 2 }}>
        <span>{label}</span>
        <span>{data[data.length - 1]} μs</span>
      </div>
      <svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" style={{ overflow: 'visible', display: 'block' }}>
        {/* Oscilloscope Background Grid Lines */}
        <line x1="0" y1={height * 0.25} x2={W} y2={height * 0.25} stroke="rgba(255,255,255,0.06)" strokeDasharray="2,4" />
        <line x1="0" y1={height * 0.5} x2={W} y2={height * 0.5} stroke="rgba(255,255,255,0.06)" strokeDasharray="2,4" />
        <line x1="0" y1={height * 0.75} x2={W} y2={height * 0.75} stroke="rgba(255,255,255,0.06)" strokeDasharray="2,4" />

        {/* Trace */}
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pts}
          style={{ filter: `drop-shadow(0 0 3px ${color})` }}
        />
      </svg>
    </div>
  )
}
