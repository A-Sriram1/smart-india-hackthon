import { Panel, HealthBar } from '../components/UI'
import { statusColor } from '../hooks/useTelemetry'
import { CHART_TOOLTIP, CHART_TICK } from '../chartTheme'
import { AreaChart, Area, XAxis, YAxis, ResponsiveContainer, Tooltip, ReferenceLine } from 'recharts'

export default function RULPage({ state, trend }) {
  if (!state) return null

  const { ai, health_breakdown: hb } = state
  const chartData = (trend || []).slice(-120).map((p, i) => ({
    t: i,
    health: p.health,
    rul: Math.max(15, (p.health / 100) * 180),
  }))

  const components = [
    { name: 'Thermal System', risk: hb?.thermal < 70 ? 'HIGH' : hb?.thermal < 85 ? 'MEDIUM' : 'LOW', value: hb?.thermal },
    { name: 'Lubrication', risk: hb?.lubrication < 70 ? 'HIGH' : hb?.lubrication < 85 ? 'MEDIUM' : 'LOW', value: hb?.lubrication },
    { name: 'Combustion', risk: hb?.combustion < 70 ? 'HIGH' : hb?.combustion < 85 ? 'MEDIUM' : 'LOW', value: hb?.combustion },
    { name: 'Mechanical', risk: hb?.mechanical < 70 ? 'HIGH' : hb?.mechanical < 85 ? 'MEDIUM' : 'LOW', value: hb?.mechanical },
    { name: 'Electrical', risk: hb?.electrical < 80 ? 'MEDIUM' : 'LOW', value: hb?.electrical },
    { name: 'Fuel System', risk: hb?.fuel_efficiency < 80 ? 'MEDIUM' : 'LOW', value: hb?.fuel_efficiency },
  ]

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-4 space-y-3">
        <Panel title="Estimated RUL">
          <div className="text-center py-6">
            <div className="text-xs text-ops-muted uppercase tracking-widest">Remaining Useful Life</div>
            <div className="text-6xl font-mono font-bold text-ops-red mt-2">{ai.rul_hours}</div>
            <div className="text-sm text-ops-muted mt-1">FLIGHT HOURS</div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-left">
              <div>
                <div className="text-xs text-ops-muted">Confidence</div>
                <div className="font-mono text-lg">{ai.rul_confidence}%</div>
              </div>
              <div>
                <div className="text-xs text-ops-muted">Prediction Range</div>
                <div className="font-mono text-sm">{ai.rul_range_low}–{ai.rul_range_high} hrs</div>
              </div>
            </div>
          </div>
        </Panel>

        <Panel title="Current Health">
          <HealthBar value={ai.health_index} />
          <p className={`text-center mt-2 uppercase font-semibold ${statusColor(ai.health_status)}`}>{ai.health_status}</p>
        </Panel>
      </div>

      <div className="col-span-8">
        <Panel title="Health Degradation Timeline">
          {chartData.length > 5 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="healthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#dc2626" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#dc2626" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="t" tick={CHART_TICK} />
                <YAxis domain={[0, 100]} tick={CHART_TICK} />
                <Tooltip contentStyle={CHART_TOOLTIP} />
                <ReferenceLine y={85} stroke="#d4a017" strokeDasharray="3 3" label={{ value: 'Degraded', fill: '#d4a017', fontSize: 10 }} />
                <ReferenceLine y={65} stroke="#dc2626" strokeDasharray="3 3" label={{ value: 'Critical', fill: '#dc2626', fontSize: 10 }} />
                <Area type="monotone" dataKey="health" stroke="#dc2626" fill="url(#healthGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-ops-muted">Building degradation history...</div>
          )}
        </Panel>
      </div>

      <div className="col-span-12">
        <Panel title="Component Risk Assessment">
          <div className="grid grid-cols-6 gap-3">
            {components.map((c) => (
              <div key={c.name} className="panel p-3 text-center">
                <div className="text-[10px] text-ops-muted uppercase mb-1">{c.name}</div>
                <div className={`text-lg font-bold uppercase ${statusColor(c.risk)}`}>{c.risk}</div>
                <div className="font-mono text-xs text-ops-muted mt-1">{c.value?.toFixed(0)}% health</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
