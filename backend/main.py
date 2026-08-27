"""AeroTwin AI — FastAPI backend with real-time telemetry ingest."""

import asyncio
import json
import os
from contextlib import asynccontextmanager
from dataclasses import asdict

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from services.telemetry_store import TelemetryStore
from services.digital_twin import DigitalTwin
from services.ai_engine import AIEngine
from services.cmapss_feeder import cmapss_stream_loop, configure_feeder, get_feeder, is_cmapss_enabled, DATA_ROOT, CmapssFeeder

telemetry_store = TelemetryStore()
digital_twin = DigitalTwin()
ai_engine = AIEngine()

prediction_history: list[dict] = []
connected_clients: set[WebSocket] = set()
_last_train_count = 0


def _deviations_for_record(record: dict) -> dict:
    expected = digital_twin.predict(
        record["rpm"], record.get("throttle", 0.7),
        record.get("altitude", 0), record.get("ambient_temp", 25),
    )
    return digital_twin.compute_deviations(record, expected)


def _maybe_retrain() -> None:
    global _last_train_count
    count = len(telemetry_store.get_history())
    if count >= 30 and count - _last_train_count >= 20:
        ai_engine.train_from_history(telemetry_store.get_history(), _deviations_for_record)
        _last_train_count = count


def build_state() -> dict | None:
    reading = telemetry_store.latest()
    if not reading:
        return None

    actual = asdict(reading)
    expected = digital_twin.predict(
        reading.rpm, reading.throttle, reading.altitude, reading.ambient_temp,
    )
    deviations = digital_twin.compute_deviations(actual, expected)
    ai_engine._history_size = len(telemetry_store.get_history())
    insight = ai_engine.analyze(actual, deviations)
    insight_dict = ai_engine.to_dict(insight)

    state = {
        "telemetry": actual,
        "digital_twin": {
            "expected": asdict(expected),
            "deviations": deviations,
            "sync_status": "LIVE" if telemetry_store.is_live() else "STALE",
        },
        "ai": insight_dict,
        "alerts": _build_alerts(insight_dict),
        "health_breakdown": {
            "thermal": round(max(0, 100 - abs(deviations.get("egt", {}).get("delta_pct", 0)) * 3), 1),
            "lubrication": round(max(0, 100 - abs(deviations.get("oil_pressure", {}).get("delta_pct", 0)) * 4), 1),
            "combustion": round(max(0, 100 - abs(deviations.get("cht", {}).get("delta_pct", 0)) * 3), 1),
            "mechanical": round(max(0, 100 - abs(deviations.get("vibration", {}).get("delta_pct", 0)) * 5), 1),
            "electrical": round(actual.get("battery_health", 95), 1),
            "fuel_efficiency": round(max(0, 100 - abs(deviations.get("fuel_flow", {}).get("delta_pct", 0)) * 2), 1),
        },
        "meta": telemetry_store.meta(),
    }

    prediction_history.append({
        "timestamp": actual["timestamp"],
        "health": insight_dict["health_index"],
        "anomaly_score": insight_dict["anomaly_score"],
        "fault": insight_dict["predicted_fault"],
        "telemetry": {k: actual[k] for k in ["rpm", "cht", "egt", "oil_pressure", "oil_temperature", "vibration"]},
    })
    if len(prediction_history) > 3000:
        prediction_history.pop(0)

    return state


def awaiting_state() -> dict:
    cmapss_ok = (DATA_ROOT / "train_FD001.txt").exists()
    msg = "No live telemetry received."
    if cmapss_ok and is_cmapss_enabled():
        msg = "Starting NASA C-MAPSS engine data stream..."
    elif cmapss_ok:
        msg = "Connect ECU or enable CMAPSS (CMAPSS_ENABLE=1)."
    else:
        msg = "Place CMAPSSData in data/cmapss or POST to /api/telemetry/ingest"
    return {
        "status": "awaiting_data",
        "meta": telemetry_store.meta(),
        "message": msg,
    }


def _build_alerts(ai: dict) -> list[dict]:
    alerts = []
    if ai["anomaly_status"] != "NORMAL":
        alerts.append({
            "level": "WARNING" if ai["anomaly_score"] < 0.7 else "CRITICAL",
            "type": "ANOMALY",
            "message": f"Anomaly detected — {ai['subsystem']}",
            "confidence": ai["fault_confidence"],
        })
    if ai["predicted_fault"] != "Normal" and ai["fault_confidence"] > 65:
        alerts.append({
            "level": ai["fault_severity"],
            "type": "FAULT_PREDICTION",
            "message": f"Predicted: {ai['predicted_fault']}",
            "confidence": ai["fault_confidence"],
        })
    if ai["health_index"] < 70:
        alerts.append({
            "level": "CRITICAL",
            "type": "HEALTH",
            "message": f"Engine health critical: {ai['health_index']}%",
            "confidence": 95,
        })
    return alerts


async def broadcast_loop():
    while True:
        if connected_clients:
            state = build_state() or awaiting_state()
            msg = json.dumps(state)
            dead = set()
            for ws in connected_clients:
                try:
                    await ws.send_text(msg)
                except Exception:
                    dead.add(ws)
            for ws in dead:
                connected_clients.discard(ws)
        await asyncio.sleep(0.5)


async def _start_serial_reader():
    port = os.environ.get("SERIAL_PORT")
    if not port:
        return
    try:
        from telemetry_reader import serial_reader_loop
        asyncio.create_task(serial_reader_loop(port, float(os.environ.get("SERIAL_BAUD", "115200"))))
    except ImportError:
        pass


async def _start_cmapss_feeder():
    if not is_cmapss_enabled():
        return
    if not (DATA_ROOT / "train_FD001.txt").exists():
        return
    dataset = os.environ.get("CMAPSS_DATASET", "FD001")
    engine_id = int(os.environ.get("CMAPSS_ENGINE", "1"))
    interval = float(os.environ.get("CMAPSS_INTERVAL", "0.8"))
    asyncio.create_task(cmapss_stream_loop(telemetry_store, _maybe_retrain, dataset, engine_id, interval))


@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.create_task(broadcast_loop())
    await _start_serial_reader()
    await _start_cmapss_feeder()
    yield


app = FastAPI(title="AeroTwin AI", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class TelemetryIngest(BaseModel):
    rpm: float
    cht: float
    egt: float
    oil_pressure: float
    oil_temperature: float
    fuel_flow: float
    vibration: float
    battery_health: float = 95.0
    injection_timing: float = 12.5
    altitude: float = 0.0
    ambient_temp: float = 25.0
    throttle: float = 0.7
    uav_id: str = ""
    mission_id: str = ""


class MissionRequest(BaseModel):
    duration_hours: float = 8.0
    altitude_ft: float = 18000
    ambient_temp_c: float = 42
    throttle_profile: str = "variable"
    health_index: float = Field(default=82, ge=0, le=100)


@app.get("/api/health")
def health_check():
    return {
        "status": "online",
        "system": "AeroTwin AI",
        "version": "2.0.0",
        "telemetry": telemetry_store.meta(),
    }


@app.get("/api/state")
def get_state():
    state = build_state()
    if not state:
        raise HTTPException(status_code=503, detail="No telemetry data available")
    return state


@app.get("/api/history")
def get_history(limit: int = 500):
    return {
        "telemetry": telemetry_store.get_history(limit),
        "predictions": prediction_history[-limit:],
    }


@app.post("/api/telemetry/ingest")
def ingest_telemetry(payload: TelemetryIngest):
    try:
        reading = telemetry_store.ingest(payload.model_dump())
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    _maybe_retrain()
    state = build_state()
    return {"status": "ok", "timestamp": reading.timestamp, "state": state}


@app.get("/api/telemetry/schema")
def telemetry_schema():
    return {
        "required": ["rpm", "cht", "egt", "oil_pressure", "oil_temperature", "fuel_flow", "vibration"],
        "optional": ["battery_health", "injection_timing", "altitude", "ambient_temp", "throttle", "uav_id", "mission_id"],
        "endpoint": "POST /api/telemetry/ingest",
        "websocket": "WS /ws/telemetry/ingest",
    }


class CmapssConfig(BaseModel):
    dataset: str = "FD001"
    engine_id: int = Field(default=1, ge=1)
    interval_sec: float = Field(default=0.8, ge=0.1, le=10.0)


@app.get("/api/cmapss/status")
def cmapss_status():
    feeder = get_feeder()
    return {
        "enabled": is_cmapss_enabled(),
        "data_available": DATA_ROOT.exists() and any(DATA_ROOT.glob("train_*.txt")),
        "feeder": feeder.meta() if feeder else None,
        "telemetry": telemetry_store.meta(),
    }


@app.post("/api/cmapss/configure")
def cmapss_configure(req: CmapssConfig):
    try:
        feeder = configure_feeder(req.dataset, req.engine_id, req.interval_sec)
        return {"status": "ok", "feeder": feeder.meta()}
    except (FileNotFoundError, ValueError) as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/cmapss/engines")
def cmapss_engines(dataset: str = "FD001"):
    try:
        feeder = CmapssFeeder(dataset=dataset, engine_id=1)
        engines = feeder.engines
        return {"dataset": dataset.upper(), "engines": engines[:50], "total": len(engines)}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/mission/simulate")
def simulate_mission(req: MissionRequest):
    health = req.health_index
    state = build_state()
    if state:
        health = state["ai"]["health_index"]
    return digital_twin.simulate_mission(
        req.duration_hours, req.altitude_ft, req.ambient_temp_c,
        req.throttle_profile, health,
    )


@app.websocket("/ws/telemetry")
async def websocket_telemetry(ws: WebSocket):
    await ws.accept()
    connected_clients.add(ws)
    try:
        await ws.send_text(json.dumps(build_state() or awaiting_state()))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        pass
    finally:
        connected_clients.discard(ws)


@app.websocket("/ws/telemetry/ingest")
async def websocket_ingest(ws: WebSocket):
    """External systems push live JSON readings: {"rpm":4500,"cht":175,...}"""
    await ws.accept()
    try:
        while True:
            raw = await ws.receive_text()
            payload = json.loads(raw)
            telemetry_store.ingest(payload)
            _maybe_retrain()
            await ws.send_text(json.dumps({"status": "ok", "readings": telemetry_store.meta()["readings_count"]}))
    except WebSocketDisconnect:
        pass
    except (json.JSONDecodeError, ValueError) as e:
        await ws.close(code=1003, reason=str(e))
