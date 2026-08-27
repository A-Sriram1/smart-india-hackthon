import { useState } from 'react'
import { Panel } from '../components/UI'
import { statusColor } from '../hooks/useTelemetry'

export default function MissionSimulatorPage({ state, simulateMission }) {
  const [params, setParams] = useState({
    duration_hours: 8,
    altitude_ft: 18000,
    ambient_temp_c: 42,
    throttle_profile: 'variable',
    health_index: state?.ai?.health_index || 82,
  })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const runSimulation = async () => {
    setLoading(true)
    const res = await simulateMission({ ...params, health_index: state?.ai?.health_index || params.health_index })
    setResult(res)
    setLoading(false)
  }

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-4">
        <Panel title="Mission Configuration">
          <div className="space-y-4">
            <Field label="Mission Duration (hours)" type="number" value={params.duration_hours}
              onChange={(v) => setParams({ ...params, duration_hours: +v })} step="0.5" min="1" max="24" />
            <Field label="Altitude (ft)" type="number" value={params.altitude_ft}
              onChange={(v) => setParams({ ...params, altitude_ft: +v })} step="1000" />
            <Field label="Ambient Temperature (°C)" type="number" value={params.ambient_temp_c}
              onChange={(v) => setParams({ ...params, ambient_temp_c: +v })} />
            <div>
              <label className="text-xs text-ops-muted uppercase tracking-wide">Throttle Profile</label>
              <select
                className="w-full mt-1 bg-ops-bg border border-ops-border rounded-sm px-3 py-2 text-sm font-mono text-ops-text"
                value={params.throttle_profile}
                onChange={(e) => setParams({ ...params, throttle_profile: e.target.value })}
              >
                <option value="variable">Variable</option>
                <option value="cruise">Cruise</option>
                <option value="climb">Climb</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-ops-muted uppercase">Current Engine Health</label>
              <div className="font-mono text-lg mt-1">{state?.ai?.health_index || 82}%</div>
            </div>
            <button
              onClick={runSimulation}
              disabled={loading}
              className="w-full py-3 bg-ops-surface border border-ops-red text-ops-red uppercase tracking-widest text-xs font-semibold hover:bg-ops-panel transition-colors disabled:opacity-50"
            >
              {loading ? 'Running Simulation...' : 'Run Digital Twin Simulation'}
            </button>
          </div>
        </Panel>
      </div>

      <div className="col-span-8">
        {result ? (
          <Panel title="Simulation Complete">
            <div className="grid grid-cols-2 gap-6">
              <div className="text-center py-4">
                <div className="text-xs text-ops-muted uppercase">Mission Reliability</div>
                <div className="text-5xl font-mono font-bold text-ops-red mt-2">{result.predicted_reliability}%</div>
              </div>
              <div className="space-y-3">
                <RiskRow label="Thermal Risk" value={result.thermal_risk} />
                <RiskRow label="Lubrication Risk" value={result.lubrication_risk} />
                <RiskRow label="Mechanical Risk" value={result.mechanical_risk} />
                <RiskRow label="Overheating Risk" value={result.overheating_risk} />
              </div>
            </div>
            <div className="mt-6 p-4 border border-ops-border bg-ops-surface rounded-sm text-center">
              <div className="text-xs text-ops-muted uppercase tracking-widest mb-2">Recommendation</div>
              <div className={`text-xl font-bold uppercase ${statusColor(result.recommendation)}`}>
                {result.recommendation}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2 text-xs font-mono text-ops-muted">
              <div>Duration: {result.mission_duration_hours}h</div>
              <div>Altitude: {result.altitude_ft} ft</div>
              <div>Ambient: {result.ambient_temp_c}°C</div>
              <div>Profile: {result.throttle_profile}</div>
            </div>
          </Panel>
        ) : (
          <Panel title="Mission Reliability Assessment">
            <div className="flex flex-col items-center justify-center h-64 text-ops-muted">
              <p className="text-sm">Configure mission parameters and run simulation</p>
              <p className="text-xs mt-2">Digital Twin will evaluate thermal, lubrication and mechanical risk</p>
            </div>
          </Panel>
        )}
      </div>
    </div>
  )
}

function Field({ label, value, onChange, ...props }) {
  return (
    <div>
      <label className="text-xs text-ops-muted uppercase tracking-wide">{label}</label>
      <input
        type={props.type || 'text'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full mt-1 bg-ops-bg border border-ops-border rounded-sm px-3 py-2 text-sm font-mono text-ops-text"
        {...props}
      />
    </div>
  )
}

function RiskRow({ label, value }) {
  return (
    <div className="flex justify-between items-center py-2 border-b border-ops-border/50">
      <span className="text-sm">{label}</span>
      <span className={`font-mono font-semibold uppercase ${statusColor(value)}`}>{value}</span>
    </div>
  )
}
