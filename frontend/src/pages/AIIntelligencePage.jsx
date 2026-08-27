import { Panel, AlertBadge } from '../components/UI'
import { statusColor, levelColor } from '../hooks/useTelemetry'
import { CHART_TOOLTIP, CHART_TICK } from '../chartTheme'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts'

export default function AIIntelligencePage({ state }) {
  if (!state) return null

  const { ai, alerts } = state
  const factors = ai.contributing_factors || []

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-4 space-y-3">
        <Panel title="Anomaly Detection">
          <div className="text-center py-4">
            <div className="text-xs text-ops-muted uppercase tracking-widest mb-2">Anomaly Score</div>
            <div className={`text-5xl font-mono font-bold ${ai.anomaly_score > 0.6 ? 'text-ops-red' : ai.anomaly_score > 0.4 ? 'text-ops-amber' : 'text-ops-green'}`}>
              {ai.anomaly_score}
            </div>
            <p className={`mt-2 font-semibold uppercase ${statusColor(ai.anomaly_status)}`}>{ai.anomaly_status}</p>
          </div>
          <div className="border-t border-ops-border pt-3">
            <MetricRow label="Subsystem" value={ai.subsystem} />
            <MetricRow label="Severity" value={ai.fault_severity} color={statusColor(ai.fault_severity)} />
          </div>
        </Panel>

        <Panel title="Fault Prediction">
          <div className="py-2">
            <div className="text-xs text-ops-muted uppercase">Predicted Fault</div>
            <div className={`text-xl font-bold mt-1 ${ai.predicted_fault !== 'Normal' ? 'text-ops-amber' : 'text-ops-green'}`}>
              {ai.predicted_fault}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <div className="text-xs text-ops-muted">Probability</div>
                <div className="font-mono text-2xl">{ai.fault_confidence}%</div>
              </div>
              <div>
                <div className="text-xs text-ops-muted">Severity</div>
                <div className={`font-mono text-lg uppercase ${statusColor(ai.fault_severity)}`}>{ai.fault_severity}</div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="col-span-5">
        <Panel title="Explainable AI — Contributing Factors">
          {factors.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={factors} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <XAxis type="number" domain={[0, 100]} tick={CHART_TICK} />
                  <YAxis type="category" dataKey="factor" width={140} tick={CHART_TICK} />
                  <Tooltip contentStyle={CHART_TOOLTIP} />
                  <Bar dataKey="contribution" radius={[0, 2, 2, 0]}>
                    {factors.map((_, i) => (
                      <Cell key={i} fill={i === 0 ? '#dc2626' : i === 1 ? '#991b1b' : '#6b7a52'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-2">
                {factors.map((f, i) => (
                  <div key={i} className="flex justify-between text-sm border-b border-ops-border/50 pb-1">
                    <span>{f.factor}</span>
                    <span className="font-mono text-ops-red">{f.contribution}%</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-ops-muted text-sm py-8 text-center">No significant contributing factors detected</p>
          )}
        </Panel>
      </div>

      <div className="col-span-3 space-y-3">
        <Panel title="Active Alerts">
          {alerts?.length ? alerts.map((a, i) => <AlertBadge key={i} alert={a} />) : (
            <p className="text-ops-green text-sm">All systems nominal</p>
          )}
        </Panel>

        <Panel title="Recommendation">
          <p className="text-sm leading-relaxed text-ops-red">{ai.recommendation}</p>
        </Panel>

        <Panel title="Model Info">
          <MetricRow label="Anomaly Model" value="Isolation Forest" />
          <MetricRow label="Fault Classifier" value="Random Forest" />
          <MetricRow label="RUL Estimator" value="XGBoost (Reg)" />
          <MetricRow label="Explainability" value="SHAP-style" />
        </Panel>
      </div>
    </div>
  )
}

function MetricRow({ label, value, color }) {
  return (
    <div className="flex justify-between py-1.5">
      <span className="text-xs text-ops-muted uppercase">{label}</span>
      <span className={`text-sm font-medium ${color || 'text-ops-text'}`}>{value}</span>
    </div>
  )
}
