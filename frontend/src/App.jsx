import { useState, useEffect, useRef } from 'react'
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { Activity, Cpu, Brain, Clock, Rocket, PlayCircle, Radio, Wifi } from 'lucide-react'
import { useTelemetry } from './hooks/useTelemetry'
import CommandOverview from './pages/CommandOverview'
import DigitalTwinPage from './pages/DigitalTwinPage'
import AIIntelligencePage from './pages/AIIntelligencePage'
import RULPage from './pages/RULPage'
import MissionSimulatorPage from './pages/MissionSimulatorPage'
import MissionReplayPage from './pages/MissionReplayPage'

const NAV = [
  { path: '/', label: 'Command Overview', icon: Activity },
  { path: '/digital-twin', label: 'Digital Twin', icon: Cpu },
  { path: '/ai-intelligence', label: 'AI Intelligence', icon: Brain },
  { path: '/rul', label: 'RUL & Degradation', icon: Clock },
  { path: '/mission-simulator', label: 'Mission Simulator', icon: Rocket },
  { path: '/mission-replay', label: 'Mission Replay', icon: PlayCircle },
]

function AppLayout() {
  const { state, connected, isLive, hasData, simulateMission, fetchHistory } = useTelemetry()
  const [time, setTime] = useState(new Date())
  const trendRef = useRef([])

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (state?.telemetry) {
      trendRef.current.push({
        t: new Date(state.telemetry.timestamp * 1000).toISOString().slice(11, 19),
        health: state.ai?.health_index,
        oil: state.telemetry.oil_pressure,
        egt: state.telemetry.egt,
      })
      if (trendRef.current.length > 200) trendRef.current.shift()
    }
  }, [state])

  const enrichedState = hasData ? { ...state, _trend: [...trendRef.current] } : null
  const uavId = state?.meta?.uav_id || state?.telemetry?.uav_id || '—'
  const missionId = state?.meta?.mission_id || state?.telemetry?.mission_id || '—'
  const cmapssLabel = state?.meta?.source === 'C-MAPSS NASA'
    ? `${state.meta.dataset} · Cycle ${state.meta.cycle}/${state.meta.max_cycle}`
    : null

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-ops-border bg-ops-surface px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                <span className="text-ops-army-light">AERO</span>TWIN <span className="text-ops-muted font-normal text-sm">AI</span>
              </h1>
              <p className="text-[10px] text-ops-muted tracking-widest">FROM ENGINE DATA TO MISSION INTELLIGENCE</p>
            </div>
            <div className="hidden md:flex gap-4 text-xs font-mono text-ops-muted border-l border-ops-border pl-4">
              <span>UAV ID: <span className="text-ops-text">{uavId}</span></span>
              <span>MISSION: <span className="text-ops-text">{missionId}</span></span>
              {cmapssLabel && (
                <span>DATA: <span className="text-ops-army">{cmapssLabel}</span></span>
              )}
              <span>UTC: <span className="text-ops-text">{time.toISOString().slice(11, 19)}</span></span>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs">
              <Wifi size={14} className={isLive ? 'text-ops-green pulse-dot' : 'text-ops-amber'} />
              <span className={isLive ? 'text-ops-green' : 'text-ops-amber'}>
                TELEMETRY: {isLive ? 'LIVE' : hasData ? 'STALE' : 'WAITING'}
              </span>
              {state?.meta?.readings_count > 0 && (
                <span className="text-ops-muted">({state.meta.readings_count} readings)</span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Radio size={14} className={connected ? 'text-ops-green pulse-dot' : 'text-ops-red'} />
              <span className={connected ? 'text-ops-green' : 'text-ops-red'}>
                SYSTEM: {connected ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="w-52 border-r border-ops-border bg-ops-surface p-2 shrink-0">
          {NAV.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-2 px-3 py-2.5 text-xs uppercase tracking-wide rounded-sm mb-0.5 transition-colors ${
                  isActive
                    ? 'bg-ops-surface text-ops-army border-l-2 border-ops-army'
                    : 'text-ops-muted hover:text-ops-text hover:bg-ops-surface'
                }`
              }
            >
              <Icon size={14} />
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-3 overflow-y-auto">
          {!hasData ? (
            <AwaitingTelemetry message={state?.message} meta={state?.meta} />
          ) : (
            <Routes>
              <Route path="/" element={<CommandOverview state={enrichedState} />} />
              <Route path="/digital-twin" element={<DigitalTwinPage state={enrichedState} />} />
              <Route path="/ai-intelligence" element={<AIIntelligencePage state={enrichedState} />} />
              <Route path="/rul" element={<RULPage state={enrichedState} trend={trendRef.current} />} />
              <Route path="/mission-simulator" element={<MissionSimulatorPage state={enrichedState} simulateMission={simulateMission} />} />
              <Route path="/mission-replay" element={<MissionReplayPage fetchHistory={fetchHistory} />} />
            </Routes>
          )}
        </main>
      </div>

      <footer className="border-t border-ops-border bg-ops-surface px-4 py-1.5 text-[10px] text-ops-muted flex justify-between">
        <span>AeroTwin AI v2.0 — Real-Time Digital Twin Platform</span>
        <span>DETECT EARLY · PREDICT FAILURE · PROTECT THE MISSION</span>
      </footer>
    </div>
  )
}

function AwaitingTelemetry({ message, meta }) {
  return (
    <div className="flex flex-col items-center justify-center h-full min-h-[60vh] gap-6">
      <div className="text-center">
        <Wifi size={48} className="text-ops-red mx-auto mb-4 pulse-dot" />
        <h2 className="text-xl font-bold text-ops-army mb-2">Awaiting Live Telemetry</h2>
        <p className="text-ops-muted text-sm max-w-lg">{message || 'Loading NASA C-MAPSS engine data...'}</p>
      </div>
      <div className="panel p-6 max-w-xl w-full font-mono text-xs space-y-3">
        <p className="text-ops-army uppercase tracking-widest text-[10px]">NASA C-MAPSS Engine Data</p>
        <p className="text-ops-muted text-xs">Real turbofan sensor data from your dataset streams automatically on startup.</p>
        <div>
          <span className="text-ops-muted">Switch engine / dataset:</span>
          <pre className="mt-1 text-ops-text bg-ops-surface border border-ops-border p-2 rounded-sm overflow-x-auto">
{`POST http://localhost:8000/api/cmapss/configure
{"dataset":"FD001","engine_id":5}`}
          </pre>
        </div>
        <div>
          <span className="text-ops-muted">Or ECU serial:</span>
          <pre className="mt-1 text-ops-text bg-ops-bg border border-ops-border p-2 rounded-sm overflow-x-auto">
{`set SERIAL_PORT=COM3
python telemetry_reader.py`}
          </pre>
        </div>
        <div>
          <span className="text-ops-muted">Or HTTP ingest:</span>
          <pre className="mt-1 text-ops-text bg-ops-bg border border-ops-border p-2 rounded-sm overflow-x-auto">
{`POST http://localhost:8000/api/telemetry/ingest
{"rpm":4500,"cht":175,"egt":640,
 "oil_pressure":52,"oil_temperature":90,
 "fuel_flow":10.5,"vibration":0.12}`}
          </pre>
        </div>
        {meta?.readings_count > 0 && (
          <p className="text-ops-amber">Last reading {meta.age_seconds}s ago — data is stale</p>
        )}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  )
}
