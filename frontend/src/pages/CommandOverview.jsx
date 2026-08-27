import { Panel, Metric, HealthBar, AlertBadge, EngineDiagram } from '../components/UI'
import { statusColor } from '../hooks/useTelemetry'
import { CHART_TOOLTIP, CHART_TICK } from '../chartTheme'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from 'recharts'

export default function CommandOverview({ state }) {
  if (!state) return <Loading />

  const { telemetry: t, ai, alerts, health_breakdown: hb } = state
  const trend = state._trend || []

  return (
    <div className="grid grid-cols-12 gap-3 h-full">
      <div className="col-span-3 space-y-3">
        <Panel title="Engine Status">
          <HealthBar value={ai.health_index} />
          <p className={`text-sm font-semibold mt-2 uppercase tracking-wide ${statusColor(ai.health_status)}`}>
            ● {ai.health_status}
          </p>
          <div className="mt-3 space-y-0">
            <Metric label="Anomaly Score" value={ai.anomaly_score} status={ai.anomaly_score > 0.5 ? 'text-ops-amber' : 'text-ops-green'} />
            <Metric label="Predicted Fault" value={ai.predicted_fault} status={ai.predicted_fault !== 'Normal' ? 'text-ops-amber' : 'text-ops-green'} />
            <Metric label="RUL" value={ai.rul_hours} unit="hrs" />
          </div>
        </Panel>

        <Panel title="Live Data">
          <Metric label="RPM" value={t.rpm} />
          <Metric label="CHT" value={t.cht} unit="°C" />
          <Metric label="EGT" value={t.egt} unit="°C" />
          <Metric label="Oil Press" value={t.oil_pressure} unit="PSI" status={t.oil_pressure < 40 ? 'text-ops-red' : ''} />
          <Metric label="Oil Temp" value={t.oil_temperature} unit="°C" status={t.oil_temperature > 100 ? 'text-ops-amber' : ''} />
          <Metric label="Fuel Flow" value={t.fuel_flow} unit="gph" />
          <Metric label="Vibration" value={t.vibration} unit="g" />
        </Panel>
      </div>

      <div className="col-span-6 space-y-3">
        <Panel title="Digital Twin">
          <EngineDiagram deviations={state.digital_twin?.deviations} />
          <div className="grid grid-cols-3 gap-2 mt-2 text-center">
            <TwinCompare label="EGT" actual={t.egt} expected={state.digital_twin?.expected?.expected_egt} unit="°C" />
            <TwinCompare label="OIL PSI" actual={t.oil_pressure} expected={state.digital_twin?.expected?.expected_oil_pressure} unit="" />
            <TwinCompare label="VIB" actual={t.vibration} expected={state.digital_twin?.expected?.expected_vibration} unit="g" />
          </div>
        </Panel>

        <Panel title="Performance Trend">
          {trend.length > 1 ? (
            <ResponsiveContainer width="100%" height={160}>
              <LineChart data={trend.slice(-60)}>
                <XAxis dataKey="t" hide />
                <YAxis domain={['auto', 'auto']} tick={CHART_TICK} width={35} />
                <Tooltip contentStyle={CHART_TOOLTIP} />
                <Line type="monotone" dataKey="health" stroke="#dc2626" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="oil" stroke="#991b1b" dot={false} strokeWidth={1.5} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-ops-muted text-sm">Collecting trend data...</div>
          )}
        </Panel>
      </div>

      <div className="col-span-3 space-y-3">
        <Panel title="Mission Status">
          <div className="space-y-2">
            <div>
              <span className="text-xs text-ops-muted">RISK LEVEL</span>
              <p className={`text-xl font-bold uppercase ${statusColor(ai.mission_risk)}`}>{ai.mission_risk}</p>
            </div>
            <div>
              <span className="text-xs text-ops-muted">RELIABILITY</span>
              <p className="font-mono text-2xl font-bold text-ops-red">{Math.max(55, 100 - (100 - ai.health_index) * 0.8).toFixed(0)}%</p>
            </div>
            <div>
              <span className="text-xs text-ops-muted">RECOMMENDATION</span>
              <p className="text-xs mt-1 text-ops-red leading-relaxed">{ai.recommendation}</p>
            </div>
          </div>
        </Panel>

        <Panel title="AI Alerts">
          {alerts?.length ? alerts.map((a, i) => <AlertBadge key={i} alert={a} />) : (
            <p className="text-sm text-ops-green">No Critical Faults</p>
          )}
        </Panel>

        <Panel title="Health Breakdown">
          {Object.entries(hb || {}).map(([k, v]) => (
            <div key={k} className="mb-2">
              <div className="flex justify-between text-xs mb-0.5">
                <span className="text-ops-muted uppercase">{k.replace('_', ' ')}</span>
                <span className="font-mono">{v}%</span>
              </div>
              <div className="h-1 bg-ops-red-light rounded-sm">
                <div className="h-full bg-ops-red rounded-sm" style={{ width: `${v}%` }} />
              </div>
            </div>
          ))}
        </Panel>
      </div>

      <div className="col-span-12">
        <Panel>
          <p className="text-sm">
            <span className="text-ops-red font-semibold uppercase text-xs tracking-widest mr-2">AI Insight:</span>
            {ai.insight_text}
          </p>
        </Panel>
      </div>
    </div>
  )
}

function TwinCompare({ label, actual, expected, unit }) {
  const delta = (actual - expected).toFixed(1)
  const bad = Math.abs(actual - expected) / (expected || 1) > 0.08
  return (
    <div className="panel p-2">
      <div className="text-[10px] text-ops-muted">{label}</div>
      <div className="font-mono text-sm">{actual}{unit}</div>
      <div className="text-[10px] text-ops-muted">exp: {expected}{unit}</div>
      <div className={`text-xs font-mono ${bad ? 'text-ops-red' : 'text-ops-green'}`}>{delta > 0 ? '+' : ''}{delta}</div>
    </div>
  )
}

function Loading() {
  return <div className="flex items-center justify-center h-64 text-ops-red">Initializing telemetry stream...</div>
}
