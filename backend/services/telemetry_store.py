"""Real-time telemetry ingest and storage — no simulated data."""

import time
from dataclasses import dataclass, asdict, fields
from typing import Optional


@dataclass
class TelemetryReading:
    timestamp: float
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


REQUIRED_FIELDS = ("rpm", "cht", "egt", "oil_pressure", "oil_temperature", "fuel_flow", "vibration")
OPTIONAL_DEFAULTS = {
    "battery_health": 95.0,
    "injection_timing": 12.5,
    "altitude": 0.0,
    "ambient_temp": 25.0,
    "throttle": 0.7,
    "uav_id": "",
    "mission_id": "",
}


class TelemetryStore:
    """Buffers live sensor readings ingested from hardware or external systems."""

    STALE_AFTER_SEC = 5.0
    MAX_HISTORY = 5000

    def __init__(self):
        self._latest: Optional[TelemetryReading] = None
        self._history: list[dict] = []
        self._ingest_count = 0
        self._source_meta: dict = {}

    def ingest(self, payload: dict, source_meta: dict | None = None) -> TelemetryReading:
        missing = [f for f in REQUIRED_FIELDS if f not in payload]
        if missing:
            raise ValueError(f"Missing required fields: {', '.join(missing)}")

        data = {f: float(payload[f]) for f in REQUIRED_FIELDS}
        for key, default in OPTIONAL_DEFAULTS.items():
            if key in ("uav_id", "mission_id"):
                data[key] = str(payload.get(key, default))
            else:
                data[key] = float(payload[key]) if key in payload else default

        reading = TelemetryReading(timestamp=time.time(), **data)
        record = asdict(reading)
        if source_meta:
            record["_source"] = source_meta
            self._source_meta = source_meta
        self._latest = reading
        self._history.append(record)
        self._ingest_count += 1
        if len(self._history) > self.MAX_HISTORY:
            self._history = self._history[-self.MAX_HISTORY:]
        return reading

    def latest(self) -> Optional[TelemetryReading]:
        return self._latest

    def latest_dict(self) -> Optional[dict]:
        return asdict(self._latest) if self._latest else None

    def get_history(self, limit: Optional[int] = None) -> list[dict]:
        if limit:
            return self._history[-limit:]
        return list(self._history)

    def age_seconds(self) -> Optional[float]:
        if not self._latest:
            return None
        return time.time() - self._latest.timestamp

    def is_live(self) -> bool:
        age = self.age_seconds()
        return age is not None and age <= self.STALE_AFTER_SEC

    def meta(self) -> dict:
        age = self.age_seconds()
        base = {
            "source": self._source_meta.get("source", "live"),
            "is_live": self.is_live(),
            "last_update": self._latest.timestamp if self._latest else None,
            "age_seconds": round(age, 2) if age is not None else None,
            "readings_count": self._ingest_count,
            "uav_id": self._latest.uav_id if self._latest else "",
            "mission_id": self._latest.mission_id if self._latest else "",
        }
        if self._source_meta:
            base.update({k: v for k, v in self._source_meta.items() if k != "source"})
        return base

    @staticmethod
    def field_names() -> list[str]:
        return [f.name for f in fields(TelemetryReading) if f.name != "timestamp"]
