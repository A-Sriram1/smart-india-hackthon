export function Panel({ title, children, className = '', action }) {
  return (
    <div className={`panel p-4 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3 border-b border-ops-border pb-2">
          {title && <h3 className="text-xs font-semibold tracking-widest text-ops-army-light uppercase">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </div>
  )
}

export function Metric({ label, value, unit, status }) {
  return (
    <div className="flex justify-between items-baseline py-1.5 border-b border-ops-border/50 last:border-0">
      <span className="text-xs text-ops-muted uppercase tracking-wide">{label}</span>
      <span className={`font-mono text-sm font-medium ${status || 'text-ops-text'}`}>
        {value}{unit && <span className="text-ops-muted text-xs ml-0.5">{unit}</span>}
      </span>
    </div>
  )
}

export function HealthBar({ value, showLabel = true }) {
  const v = Math.max(0, Math.min(100, value || 0))
  let color = 'bg-ops-green'
  if (v < 65) color = 'bg-ops-red'
  else if (v < 85) color = 'bg-ops-amber'

  return (
    <div>
      {showLabel && (
        <div className="flex justify-between mb-1">
          <span className="text-xs text-ops-muted">ENGINE HEALTH</span>
          <span className="font-mono text-lg font-bold text-ops-red">{v}%</span>
        </div>
      )}
      <div className="h-2 bg-ops-red-light rounded-sm overflow-hidden">
        <div className={`h-full ${color} transition-all duration-500`} style={{ width: `${v}%` }} />
      </div>
    </div>
  )
}

export function AlertBadge({ alert }) {
  const cls = alert.level === 'CRITICAL' || alert.level === 'HIGH'
    ? 'border-ops-red text-ops-red glow-red bg-ops-red/15'
    : alert.level === 'MEDIUM' || alert.level === 'WARNING'
    ? 'border-ops-amber text-ops-amber glow-amber bg-ops-amber/15'
    : 'border-ops-green text-ops-green bg-ops-green/15'

  return (
    <div className={`border rounded-sm p-3 ${cls}`}>
      <div className="flex justify-between items-start">
        <div>
          <span className="text-[10px] uppercase tracking-widest opacity-70">{alert.type}</span>
          <p className="text-sm font-medium mt-0.5">{alert.message}</p>
        </div>
        <span className="font-mono text-xs">{alert.confidence?.toFixed(0)}%</span>
      </div>
    </div>
  )
}

export function EngineDiagram({ deviations, highlight }) {
  const getGlow = (key) => {
    const dev = Math.abs(deviations?.[key]?.delta_pct || 0)
    if (dev > 10) return 'stroke-ops-red'
    if (dev > 5) return 'stroke-ops-amber'
    return 'stroke-ops-border'
  }

  return (
    <svg viewBox="0 0 280 200" className="w-full max-w-xs mx-auto">
      <rect x="90" y="60" width="100" height="80" rx="4" fill="rgba(255, 255, 255, 0.4)" stroke="#d4d9cc" strokeWidth="1.5" />
      <text x="140" y="105" textAnchor="middle" fill="#6b7280" fontSize="10" fontFamily="monospace">ENGINE</text>

      <circle cx="140" cy="45" r="18" fill="none" stroke={getGlow('cht')} strokeWidth="2" className={highlight === 'cht' ? 'glow-amber' : ''} />
      <text x="140" y="49" textAnchor="middle" fill="#4b5320" fontSize="8">CHT</text>

      <rect x="115" y="145" width="50" height="20" rx="2" fill="rgba(255, 255, 255, 0.4)" stroke={getGlow('egt')} strokeWidth="1.5" />
      <text x="140" y="158" textAnchor="middle" fill="#4b5320" fontSize="7">EGT</text>

      <rect x="60" y="75" width="25" height="50" rx="2" fill="rgba(255, 255, 255, 0.4)" stroke={getGlow('oil_pressure')} strokeWidth="1.5" />
      <text x="72" y="102" textAnchor="middle" fill="#4b5320" fontSize="6" transform="rotate(-90 72 102)">OIL</text>

      <circle cx="200" cy="100" r="12" fill="none" stroke={getGlow('vibration')} strokeWidth="1.5" />
      <text x="200" y="103" textAnchor="middle" fill="#4b5320" fontSize="6">VIB</text>

      <line x1="140" y1="20" x2="140" y2="27" stroke="#d4d9cc" strokeWidth="1" />
      <text x="140" y="16" textAnchor="middle" fill="#6b7280" fontSize="7">RPM</text>
    </svg>
  )
}
