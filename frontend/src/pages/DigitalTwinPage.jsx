import { Panel, Metric } from '../components/UI'
import { statusColor } from '../hooks/useTelemetry'

export default function DigitalTwinPage({ state }) {
  if (!state) return null

  const { telemetry: t, digital_twin: dt, ai } = state
  const devs = dt?.deviations || {}

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-4">
        <Panel title="Real Engine Data">
          <Metric label="RPM" value={t.rpm} />
          <Metric label="EGT" value={t.egt} unit="°C" />
          <Metric label="CHT" value={t.cht} unit="°C" />
          <Metric label="Oil Pressure" value={t.oil_pressure} unit="PSI" />
          <Metric label="Oil Temperature" value={t.oil_temperature} unit="°C" />
          <Metric label="Fuel Flow" value={t.fuel_flow} unit="gph" />
          <Metric label="Vibration" value={t.vibration} unit="g" />
          <Metric label="Throttle" value={(t.throttle * 100).toFixed(0)} unit="%" />
          <Metric label="Altitude" value={t.altitude} unit="ft" />
        </Panel>
      </div>

      <div className="col-span-4">
        <Panel title="Digital Twin Expectation">
          <Metric label="Expected RPM" value={dt?.expected?.expected_rpm} />
          <Metric label="Expected EGT" value={dt?.expected?.expected_egt} unit="°C" />
          <Metric label="Expected CHT" value={dt?.expected?.expected_cht} unit="°C" />
          <Metric label="Expected Oil PSI" value={dt?.expected?.expected_oil_pressure} unit="PSI" />
          <Metric label="Expected Oil Temp" value={dt?.expected?.expected_oil_temp} unit="°C" />
          <Metric label="Expected Fuel Flow" value={dt?.expected?.expected_fuel_flow} unit="gph" />
          <Metric label="Expected Vibration" value={dt?.expected?.expected_vibration} unit="g" />
          <div className="mt-3 pt-2 border-t border-ops-border">
            <span className="text-xs text-ops-muted">SYNC STATUS</span>
            <p className="text-ops-green font-mono text-sm">{dt?.sync_status}</p>
          </div>
        </Panel>
      </div>

      <div className="col-span-4">
        <Panel title="Deviation Analysis">
          {Object.entries(devs).map(([key, d]) => (
            <DeviationRow key={key} name={key} data={d} />
          ))}
          <div className="mt-4 p-3 border border-ops-border rounded-sm">
            <span className="text-[10px] text-ops-muted uppercase tracking-widest">AI Status</span>
            <p className={`font-semibold mt-1 ${statusColor(ai.anomaly_status)}`}>
              {ai.anomaly_status === 'NORMAL' ? 'WITHIN ENVELOPE' : ai.subsystem?.toUpperCase() + ' ANOMALY'}
            </p>
          </div>
        </Panel>
      </div>

      <div className="col-span-12">
        <Panel title="Real vs Expected — EGT Example">
          <div className="flex items-center justify-center gap-8 py-6 font-mono">
            <div className="text-center">
              <div className="text-xs text-ops-muted mb-1">REAL ENGINE</div>
              <div className="text-3xl text-ops-text">{t.egt}°C</div>
            </div>
            <div className="text-ops-muted text-2xl">→</div>
            <div className="text-center">
              <div className="text-xs text-ops-muted mb-1">DIGITAL TWIN</div>
              <div className="text-3xl text-ops-red">{dt?.expected?.expected_egt}°C</div>
            </div>
            <div className="text-ops-muted text-2xl">→</div>
            <div className="text-center">
              <div className="text-xs text-ops-muted mb-1">DEVIATION</div>
              <div className={`text-3xl ${Math.abs(devs.egt?.delta || 0) > 20 ? 'text-ops-red' : 'text-ops-amber'}`}>
                {devs.egt?.delta > 0 ? '+' : ''}{devs.egt?.delta}°C
              </div>
            </div>
          </div>
        </Panel>
      </div>

      {ai.virtual_sensors && Object.keys(ai.virtual_sensors).length > 0 && (
        <div className="col-span-12">
          <Panel title="AI Virtual Sensor">
            {Object.entries(ai.virtual_sensors).map(([sensor, data]) => (
              <div key={sensor} className="grid grid-cols-4 gap-4">
                <div>
                  <span className="text-xs text-ops-muted uppercase">{sensor} Sensor</span>
                  <p className={`font-semibold ${statusColor(data.status)}`}>{data.status}</p>
                </div>
                <div>
                  <span className="text-xs text-ops-muted">Physical Value</span>
                  <p className="font-mono">{data.physical_value ?? 'UNAVAILABLE'}</p>
                </div>
                <div>
                  <span className="text-xs text-ops-muted">AI Virtual Sensor</span>
                  <p className="font-mono text-ops-red">{data.virtual_value}°C</p>
                </div>
                <div>
                  <span className="text-xs text-ops-muted">Confidence</span>
                  <p className="font-mono">{data.confidence}%</p>
                </div>
              </div>
            ))}
          </Panel>
        </div>
      )}
    </div>
  )
}

function DeviationRow({ name, data }) {
  const pct = Math.abs(data.delta_pct || 0)
  const color = pct > 10 ? 'text-ops-red' : pct > 5 ? 'text-ops-amber' : 'text-ops-green'
  return (
    <div className="flex justify-between items-center py-2 border-b border-ops-border/50">
      <span className="text-xs uppercase text-ops-muted">{name.replace('_', ' ')}</span>
      <span className={`font-mono text-sm ${color}`}>
        {data.delta > 0 ? '+' : ''}{data.delta} ({data.delta_pct > 0 ? '+' : ''}{data.delta_pct}%)
      </span>
    </div>
  )
}
