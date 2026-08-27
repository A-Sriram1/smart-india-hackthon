import { useState, useEffect, useRef } from 'react'
import { Panel } from '../components/UI'
import { statusColor } from '../hooks/useTelemetry'
import { CHART_TOOLTIP, CHART_TICK } from '../chartTheme'
import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip, ReferenceDot } from 'recharts'

export default function MissionReplayPage({ fetchHistory }) {
  const [history, setHistory] = useState({ telemetry: [], predictions: [] })
  const [playing, setPlaying] = useState(false)
  const [index, setIndex] = useState(0)
  const [speed, setSpeed] = useState(1)
  const timerRef = useRef(null)

  useEffect(() => {
    fetchHistory(500).then(setHistory)
    const interval = setInterval(() => fetchHistory(500).then(setHistory), 5000)
    return () => clearInterval(interval)
  }, [fetchHistory])

  const predictions = history.predictions || []
  const maxIndex = Math.max(0, predictions.length - 1)

  useEffect(() => {
    if (playing && predictions.length > 0) {
      timerRef.current = setInterval(() => {
        setIndex((i) => (i >= maxIndex ? 0 : i + 1))
      }, 400 / speed)
    }
    return () => clearInterval(timerRef.current)
  }, [playing, speed, maxIndex, predictions.length])

  const chartData = predictions.slice(0, index + 1).map((p, i) => ({
    i,
    health: p.health,
    oil: p.telemetry?.oil_pressure,
    egt: p.telemetry?.egt,
    anomaly: p.anomaly_score,
  }))

  const anomalies = predictions.filter((p) => p.anomaly_score > 0.5)

  const events = [
    { time: '00:00', event: 'TAKEOFF', type: 'info' },
    { time: '00:15', event: 'CLIMB', type: 'info' },
    { time: '01:20', event: 'CRUISE', type: 'info' },
    ...anomalies.slice(0, 3).map((a, i) => ({
      time: `${String(Math.floor(a.timestamp / 60)).padStart(2, '0')}:${String(Math.floor(a.timestamp % 60)).padStart(2, '0')}`,
      event: `ANOMALY: ${a.fault}`,
      type: 'warning',
    })),
    { time: '06:00', event: 'LANDING', type: 'info' },
  ]

  const current = predictions[index]

  return (
    <div className="grid grid-cols-12 gap-3">
      <div className="col-span-8">
        <Panel title="Historical Telemetry Replay"
          action={
            <div className="flex gap-2 items-center">
              <button onClick={() => setPlaying(!playing)} className="px-3 py-1 text-xs border border-ops-border hover:border-ops-red hover:text-ops-red">
                {playing ? 'PAUSE' : 'PLAY'}
              </button>
              <select value={speed} onChange={(e) => setSpeed(+e.target.value)} className="bg-ops-bg border border-ops-border text-ops-text text-xs px-2 py-1">
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={4}>4x</option>
              </select>
            </div>
          }
        >
          <input
            type="range" min={0} max={maxIndex} value={index}
            onChange={(e) => { setIndex(+e.target.value); setPlaying(false) }}
            className="w-full mb-4 accent-red-600"
          />
          {chartData.length > 1 ? (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={chartData}>
                <XAxis dataKey="i" tick={CHART_TICK} />
                <YAxis yAxisId="left" domain={[0, 100]} tick={CHART_TICK} />
                <YAxis yAxisId="right" orientation="right" domain={['auto', 'auto']} tick={CHART_TICK} />
                <Tooltip contentStyle={CHART_TOOLTIP} />
                <Line yAxisId="left" type="monotone" dataKey="health" stroke="#dc2626" dot={false} strokeWidth={2} name="Health" />
                <Line yAxisId="right" type="monotone" dataKey="oil" stroke="#991b1b" dot={false} strokeWidth={1.5} name="Oil PSI" />
                <Line yAxisId="right" type="monotone" dataKey="egt" stroke="#b45309" dot={false} strokeWidth={1.5} name="EGT" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-64 flex items-center justify-center text-ops-muted">Waiting for mission data...</div>
          )}
        </Panel>

        {current && (
          <Panel title="Replay Frame" className="mt-3">
            <div className="grid grid-cols-6 gap-3 font-mono text-sm">
              <Stat label="Health" value={`${current.health}%`} />
              <Stat label="RPM" value={current.telemetry?.rpm} />
              <Stat label="EGT" value={`${current.telemetry?.egt}°C`} />
              <Stat label="Oil PSI" value={current.telemetry?.oil_pressure} />
              <Stat label="Anomaly" value={current.anomaly_score} />
              <Stat label="Fault" value={current.fault} />
            </div>
          </Panel>
        )}
      </div>

      <div className="col-span-4 space-y-3">
        <Panel title="Mission Timeline">
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {events.map((e, i) => (
              <div key={i} className="flex gap-3 text-sm border-l-2 border-ops-border pl-3 py-1"
                style={{ borderColor: e.type === 'warning' ? '#b45309' : '#d4d9cc' }}>
                <span className="font-mono text-ops-muted text-xs w-12">{e.time}</span>
                <span className={e.type === 'warning' ? 'text-ops-amber' : 'text-ops-text'}>{e.event}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Fault Development">
          {anomalies.length ? anomalies.slice(-5).reverse().map((a, i) => (
            <div key={i} className="text-xs border-b border-ops-border/50 py-2">
              <span className="text-ops-muted font-mono">T+{a.timestamp?.toFixed(0)}s</span>
              <span className={`ml-2 ${statusColor(a.fault)}`}>{a.fault}</span>
              <span className="float-right font-mono">{a.anomaly_score?.toFixed(2)}</span>
            </div>
          )) : (
            <p className="text-ops-green text-sm">No anomalies recorded yet</p>
          )}
        </Panel>
      </div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <div className="text-[10px] text-ops-muted uppercase">{label}</div>
      <div>{value}</div>
    </div>
  )
}
