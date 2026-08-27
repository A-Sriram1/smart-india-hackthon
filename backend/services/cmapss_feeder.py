"""NASA C-MAPSS turbofan dataset → AeroTwin telemetry stream."""

from __future__ import annotations

import asyncio
import os
from pathlib import Path
from typing import Optional

import numpy as np

# Column layout per NASA readme (0-indexed)
COL_UNIT = 0
COL_CYCLE = 1
COL_OP1 = 2
COL_OP2 = 3
COL_OP3 = 4
# Sensors s1..s21 at indices 5..25
# s2=T24(~642), s3=T30(~1589), s4=T50(~1400), s8=Nc(~2388), s12=P30, s14, s15

DATA_ROOT = Path(__file__).resolve().parents[2] / "data" / "cmapss"


def _default_data_path(dataset: str) -> Path:
    return DATA_ROOT / f"train_{dataset}.txt"


def _load_rul(dataset: str) -> dict[int, float]:
    path = DATA_ROOT / f"RUL_{dataset}.txt"
    if not path.exists():
        return {}
    values = np.loadtxt(path, dtype=float)
    if values.ndim == 0:
        values = np.array([values])
    return {i + 1: float(v) for i, v in enumerate(values)}


class CmapssFeeder:
    """Streams real C-MAPSS engine cycles as live telemetry."""

    def __init__(
        self,
        dataset: str = "FD001",
        engine_id: int = 1,
        interval_sec: float = 0.8,
        loop: bool = True,
        data_path: Optional[Path] = None,
    ):
        self.dataset = dataset.upper()
        self.engine_id = engine_id
        self.interval_sec = interval_sec
        self.loop = loop
        self.data_path = data_path or _default_data_path(self.dataset)
        self._rows: np.ndarray | None = None
        self._index = 0
        self._rul_map = _load_rul(self.dataset)
        self._test_rul: Optional[float] = None

    def load(self) -> None:
        if not self.data_path.exists():
            raise FileNotFoundError(f"C-MAPSS data not found: {self.data_path}")
        raw = np.loadtxt(self.data_path)
        if raw.ndim == 1:
            raw = raw.reshape(1, -1)
        mask = raw[:, COL_UNIT].astype(int) == self.engine_id
        self._rows = raw[mask]
        if len(self._rows) == 0:
            raise ValueError(f"Engine unit {self.engine_id} not found in {self.data_path.name}")
        self._index = 0
        max_cycle = int(self._rows[-1, COL_CYCLE])
        if self.engine_id in self._rul_map:
            self._test_rul = self._rul_map[self.engine_id]
        else:
            # Training trajectories: RUL = remaining cycles to failure
            self._test_rul = float(max_cycle)

    @property
    def total_cycles(self) -> int:
        return len(self._rows) if self._rows is not None else 0

    @property
    def engines(self) -> list[int]:
        if not self.data_path.exists():
            return []
        all_data = np.loadtxt(self.data_path)
        if all_data.ndim == 1:
            all_data = all_data.reshape(1, -1)
        return sorted(set(all_data[:, COL_UNIT].astype(int).tolist()))

    def _scale(self, value: float, src_lo: float, src_hi: float, dst_lo: float, dst_hi: float) -> float:
        if src_hi == src_lo:
            return (dst_lo + dst_hi) / 2
        t = (value - src_lo) / (src_hi - src_lo)
        return dst_lo + t * (dst_hi - dst_lo)

    def _row_to_telemetry(self, row: np.ndarray) -> dict:
        s = row[5:26]
        cycle = int(row[COL_CYCLE])
        max_cycle = int(self._rows[-1, COL_CYCLE])
        progress = cycle / max(max_cycle, 1)

        # Map turbofan sensors → piston-engine dashboard units
        rpm = float(s[7]) * (4500.0 / 2388.0)          # Nc core speed
        cht = float(s[1]) * (175.0 / 642.0)            # T24
        egt = float(s[2]) * (640.0 / 1589.0)           # T30
        oil_pressure = float(s[11]) * (50.0 / 521.0)    # P30 proxy
        oil_temperature = 85.0 + progress * 25.0 + float(s[3]) * 0.01
        fuel_flow = 8.0 + float(s[8]) / 1200.0
        vibration = 0.10 + progress * 0.20 + abs(float(s[13]) - float(s[12])) * 0.0001

        # Degradation reduces effective health over the trajectory
        health_factor = max(0.35, 1.0 - progress * 0.55)
        oil_pressure *= health_factor
        battery_health = max(72.0, 98.0 - progress * 22.0)

        remaining_cycles = max(0, max_cycle - cycle)
        rul_hours = remaining_cycles * 1.5  # ~1.5 hr per flight cycle

        altitude = float(row[COL_OP3]) * 180.0          # op setting → feet scale
        ambient_temp = float(s[0]) * (35.0 / 518.0)
        throttle = min(0.95, max(0.4, float(row[COL_OP1]) * 50.0 + 0.65))

        return {
            "rpm": round(rpm, 1),
            "cht": round(cht, 1),
            "egt": round(egt, 1),
            "oil_pressure": round(max(28.0, oil_pressure), 1),
            "oil_temperature": round(min(115.0, oil_temperature), 1),
            "fuel_flow": round(fuel_flow, 2),
            "vibration": round(min(0.45, vibration), 3),
            "battery_health": round(battery_health, 1),
            "injection_timing": round(12.5 + progress * 2.0, 2),
            "altitude": round(altitude, 0),
            "ambient_temp": round(ambient_temp, 1),
            "throttle": round(throttle, 2),
            "uav_id": f"CMAPSS-{self.dataset}",
            "mission_id": f"ENG-{self.engine_id:03d}",
            "_cmapss": {
                "dataset": self.dataset,
                "engine_id": self.engine_id,
                "cycle": cycle,
                "max_cycle": max_cycle,
                "remaining_cycles": remaining_cycles,
                "rul_hours": round(rul_hours, 1),
                "progress_pct": round(progress * 100, 1),
            },
        }

    def next_payload(self) -> dict | None:
        if self._rows is None:
            self.load()
        if self._index >= len(self._rows):
            if not self.loop:
                return None
            self._index = 0
        row = self._rows[self._index]
        self._index += 1
        return self._row_to_telemetry(row)

    def meta(self) -> dict:
        return {
            "source": "C-MAPSS NASA",
            "dataset": self.dataset,
            "engine_id": self.engine_id,
            "total_cycles": self.total_cycles,
            "current_index": self._index,
            "data_file": self.data_path.name,
        }


_feeder: CmapssFeeder | None = None


def get_feeder() -> CmapssFeeder | None:
    return _feeder


def configure_feeder(
    dataset: str = "FD001",
    engine_id: int = 1,
    interval_sec: float = 0.8,
    loop: bool = True,
) -> CmapssFeeder:
    global _feeder
    _feeder = CmapssFeeder(
        dataset=dataset,
        engine_id=engine_id,
        interval_sec=interval_sec,
        loop=loop,
    )
    _feeder.load()
    return _feeder


async def cmapss_stream_loop(
    telemetry_store,
    maybe_retrain,
    dataset: str = "FD001",
    engine_id: int = 1,
    interval_sec: float = 0.8,
):
    """Background task: stream C-MAPSS cycles into telemetry store."""
    global _feeder
    try:
        feeder = configure_feeder(dataset, engine_id, interval_sec)
        print(f"[AeroTwin] C-MAPSS stream: {feeder.dataset} engine {feeder.engine_id} ({feeder.total_cycles} cycles)")
    except (FileNotFoundError, ValueError) as e:
        print(f"[AeroTwin] C-MAPSS feeder failed: {e}")
        return

    while True:
        payload = feeder.next_payload()
        if payload is None:
            await asyncio.sleep(interval_sec)
            continue
        cmapss_meta = payload.pop("_cmapss", {})
        telemetry_store.ingest(payload, source_meta={
            **feeder.meta(),
            **cmapss_meta,
        })
        maybe_retrain()
        await asyncio.sleep(interval_sec)


def is_cmapss_enabled() -> bool:
    val = os.environ.get("CMAPSS_ENABLE", "1").lower()
    return val not in ("0", "false", "no", "off")
