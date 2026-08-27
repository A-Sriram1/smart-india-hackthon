import { useEffect, useState, useCallback, useRef } from 'react'

const WS_URL = `ws://${window.location.hostname}:8000/ws/telemetry`
const API_URL = `http://${window.location.hostname}:8000`

export function useTelemetry() {
  const [state, setState] = useState(null)
  const [connected, setConnected] = useState(false)
  const wsRef = useRef(null)

  useEffect(() => {
    let ws
    let retryTimer

    function connect() {
      ws = new WebSocket(WS_URL)
      wsRef.current = ws

      ws.onopen = () => setConnected(true)
      ws.onclose = () => {
        setConnected(false)
        retryTimer = setTimeout(connect, 2000)
      }
      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data)
          if (data.status === 'awaiting_data') {
            setState({ awaiting: true, meta: data.meta, message: data.message })
          } else {
            setState(data)
          }
        } catch {}
      }
    }

    connect()
    return () => {
      clearTimeout(retryTimer)
      ws?.close()
    }
  }, [])

  const simulateMission = useCallback(async (params) => {
    const res = await fetch(`${API_URL}/api/mission/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    })
    return res.json()
  }, [])

  const fetchHistory = useCallback(async (limit = 500) => {
    const res = await fetch(`${API_URL}/api/history?limit=${limit}`)
    return res.json()
  }, [])

  const isLive = state?.meta?.is_live ?? false
  const hasData = state && !state.awaiting

  return { state, connected, isLive, hasData, simulateMission, fetchHistory }
}

export function statusColor(status) {
  if (!status) return 'text-ops-muted'
  const s = status.toUpperCase()
  if (s.includes('CRITICAL') || s.includes('HIGH') || s.includes('ABNORMAL')) return 'text-ops-red'
  if (s.includes('DEGRADED') || s.includes('MEDIUM') || s.includes('WARNING') || s.includes('INVESTIGATION')) return 'text-ops-amber'
  if (s.includes('HEALTHY') || s.includes('LOW') || s.includes('NOMINAL') || s.includes('NORMAL') || s.includes('CAPABLE')) return 'text-ops-green'
  return 'text-ops-army-light'
}

export function levelColor(level) {
  const l = (level || '').toUpperCase()
  if (l === 'CRITICAL' || l === 'HIGH') return 'border-ops-red text-ops-red bg-red-50'
  if (l === 'MEDIUM' || l === 'WARNING') return 'border-ops-amber text-ops-amber bg-amber-50'
  return 'border-ops-green text-ops-green bg-green-50'
}
